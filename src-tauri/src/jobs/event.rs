//! A hook payload reduced to what the app needs, passed to it as one small file per event.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::Path;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

/// Longest background command kept, enough to tell a dev server from a test run.
const COMMAND_LIMIT: usize = 300;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BackgroundTask {
    pub kind: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub command: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AgentEvent {
    pub pane: String,
    /// `session`, `working`, `attention`, `done`, `failed`, `interrupted` or `end`.
    pub kind: String,
    /// The subagent that raised it; `None` is the main conversation.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub actor: Option<String>,
    /// What was still running when the turn ended.
    #[serde(default)]
    pub background: Vec<BackgroundTask>,
}

/// What a hook event means for the job, or `None` when it changes nothing.
fn kind_of(payload: &Value) -> Option<&'static str> {
    let field = |name: &str| payload.get(name).and_then(Value::as_str).unwrap_or("");
    Some(match field("hook_event_name") {
        // A compaction happens in the middle of the work.
        "SessionStart" if field("source") != "compact" => "session",
        "UserPromptSubmit" | "PostToolUse" | "PostToolUseFailure" => "working",
        "PermissionRequest" => "attention",
        // Only registered for the tools that stop to ask the user something.
        "PreToolUse" => "attention",
        "Notification" => match field("notification_type") {
            "permission_prompt" | "elicitation_dialog" | "agent_needs_input" => "attention",
            _ => return None,
        },
        "Stop" => "done",
        "StopFailure" => "failed",
        "Interrupt" => "interrupted",
        "SessionEnd" => "end",
        _ => return None,
    })
}

fn running_tasks(payload: &Value) -> Vec<BackgroundTask> {
    let Some(tasks) = payload.get("background_tasks").and_then(Value::as_array) else {
        return Vec::new();
    };
    let text = |task: &Value, name: &str| task.get(name).and_then(Value::as_str).map(str::to_owned);
    tasks
        .iter()
        .filter(|task| text(task, "status").is_none_or(|status| status == "running"))
        .map(|task| BackgroundTask {
            kind: text(task, "type").unwrap_or_default(),
            command: text(task, "command").map(|c| c.chars().take(COMMAND_LIMIT).collect()),
        })
        .collect()
}

fn parse(payload: &str, pane: &str) -> Option<AgentEvent> {
    let payload: Value = serde_json::from_str(payload).ok()?;
    let kind = kind_of(&payload)?;
    Some(AgentEvent {
        pane: pane.to_owned(),
        kind: kind.to_owned(),
        actor: payload
            .get("agent_id")
            .and_then(Value::as_str)
            .map(str::to_owned),
        background: if kind == "done" {
            running_tasks(&payload)
        } else {
            Vec::new()
        },
    })
}

/// Writes the event of a hook payload into `dir`. The file appears whole (written aside, then
/// renamed) and its name sorts by the time of the event.
pub fn record(payload: &str, pane: &str, dir: &Path) -> std::io::Result<()> {
    static COUNT: AtomicU64 = AtomicU64::new(0);
    let Some(event) = parse(payload, pane) else {
        return Ok(());
    };
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    let name = format!(
        "{now:030}-{}-{}",
        std::process::id(),
        COUNT.fetch_add(1, Ordering::Relaxed)
    );
    let draft = dir.join(format!("{name}.tmp"));
    std::fs::write(&draft, serde_json::to_vec(&event)?)?;
    std::fs::rename(draft, dir.join(format!("{name}.json")))
}

/// Takes every event waiting in `dir`, oldest first, and deletes the files.
pub fn drain(dir: &Path) -> Vec<AgentEvent> {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut files: Vec<_> = entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.extension().is_some_and(|ext| ext == "json"))
        .collect();
    files.sort();
    files
        .into_iter()
        .filter_map(|path| {
            let event = std::fs::read(&path)
                .ok()
                .and_then(|bytes| serde_json::from_slice(&bytes).ok());
            let _ = std::fs::remove_file(&path);
            event
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    fn kind(payload: &str) -> Option<String> {
        parse(payload, "s:claude").map(|e| e.kind)
    }

    #[test]
    fn each_hook_maps_to_what_it_means_for_the_job() {
        let of = |name: &str| kind(&format!(r#"{{"hook_event_name":"{name}"}}"#));
        assert_eq!(of("UserPromptSubmit").as_deref(), Some("working"));
        assert_eq!(of("PostToolUse").as_deref(), Some("working"));
        assert_eq!(of("PermissionRequest").as_deref(), Some("attention"));
        assert_eq!(of("Stop").as_deref(), Some("done"));
        assert_eq!(of("StopFailure").as_deref(), Some("failed"));
        assert_eq!(of("Interrupt").as_deref(), Some("interrupted"));
        assert_eq!(of("SessionEnd").as_deref(), Some("end"));
        assert_eq!(of("SubagentStop"), None);
        assert_eq!(kind("not json"), None);
    }

    #[test]
    fn compaction_and_the_idle_reminder_change_nothing() {
        assert_eq!(
            kind(r#"{"hook_event_name":"SessionStart","source":"compact"}"#),
            None
        );
        assert_eq!(
            kind(r#"{"hook_event_name":"Notification","notification_type":"idle_prompt"}"#),
            None
        );
    }

    /// The shape Claude Code 2.1.357 sends while a background subagent is still working.
    #[test]
    fn a_stop_lists_what_is_still_running_and_nothing_the_user_said() {
        let payload = r#"{"hook_event_name":"Stop","last_assistant_message":"secret",
            "background_tasks":[
              {"id":"a","type":"subagent","status":"running","description":"d"},
              {"id":"b","type":"shell","status":"running","command":"pnpm dev"},
              {"id":"c","type":"shell","status":"completed","command":"ls"}]}"#;
        let event = parse(payload, "s:claude").unwrap();
        assert_eq!(event.background.len(), 2);
        assert_eq!(event.background[1].command.as_deref(), Some("pnpm dev"));
        assert!(!serde_json::to_string(&event).unwrap().contains("secret"));
    }

    #[test]
    fn events_are_drained_once_in_the_order_they_happened() {
        let dir = tempdir().unwrap();
        for name in ["UserPromptSubmit", "SubagentStart", "Stop"] {
            let payload = format!(r#"{{"hook_event_name":"{name}"}}"#);
            record(&payload, "s:claude", dir.path()).unwrap();
        }
        let kinds: Vec<_> = drain(dir.path()).into_iter().map(|e| e.kind).collect();
        assert_eq!(kinds, ["working", "done"]);
        assert!(drain(dir.path()).is_empty());
    }
}
