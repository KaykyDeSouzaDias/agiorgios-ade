//! When each terminal started and stopped working or waiting (ADR 0019): one line of JSON per
//! change, holding a time, a terminal id and a phase. Kept for 90 days.

use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

const KEPT_MS: i64 = 90 * 86_400_000;
/// Longest terminal id accepted; the app's own are far shorter.
const PANE_LIMIT: usize = 200;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Phase {
    /// An agent is working.
    Working,
    /// An agent is waiting for a permission or an answer.
    Waiting,
    /// A long command is running in a shell.
    Shell,
    Idle,
    /// The app opened: whatever was still open ended with the previous run.
    Start,
    /// The app closed, and its terminals with it.
    Stop,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ActivityEvent {
    /// Unix milliseconds.
    pub at: i64,
    /// `<session>:<terminal>`; empty for the app's own start and stop.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub pane: String,
    pub phase: Phase,
}

pub fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as i64)
}

pub struct ActivityLog {
    path: PathBuf,
    lock: Mutex<()>,
}

impl ActivityLog {
    pub fn new(path: PathBuf) -> Self {
        Self {
            path,
            lock: Mutex::new(()),
        }
    }

    pub fn append(&self, at: i64, pane: &str, phase: Phase) -> std::io::Result<()> {
        let event = ActivityEvent {
            at,
            pane: pane.chars().take(PANE_LIMIT).collect(),
            phase,
        };
        let mut line = serde_json::to_string(&event)?;
        line.push('\n');
        let _guard = self.lock.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(dir) = self.path.parent() {
            fs::create_dir_all(dir)?;
        }
        let mut file = fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(&self.path)?;
        file.write_all(line.as_bytes())
    }

    /// Every kept event, oldest first. A line cut by a crash is skipped.
    pub fn read(&self) -> Vec<ActivityEvent> {
        let _guard = self.lock.lock().unwrap_or_else(|e| e.into_inner());
        fs::read_to_string(&self.path)
            .unwrap_or_default()
            .lines()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }

    /// Drops what is older than 90 days.
    pub fn prune(&self, now: i64) -> std::io::Result<()> {
        let events = self.read();
        let kept: Vec<_> = events.iter().filter(|e| e.at >= now - KEPT_MS).collect();
        if kept.len() == events.len() {
            return Ok(());
        }
        let mut text = String::new();
        for event in kept {
            text.push_str(&serde_json::to_string(event)?);
            text.push('\n');
        }
        let _guard = self.lock.lock().unwrap_or_else(|e| e.into_inner());
        let draft = self.path.with_extension("tmp");
        fs::write(&draft, text)?;
        fs::rename(draft, &self.path)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn events_are_read_back_in_order_and_a_cut_line_is_skipped() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("data").join("activity.jsonl");
        let log = ActivityLog::new(path.clone());
        assert!(log.read().is_empty());

        log.append(1, "", Phase::Start).unwrap();
        log.append(2, "s-1:claude", Phase::Working).unwrap();
        fs::OpenOptions::new()
            .append(true)
            .open(&path)
            .unwrap()
            .write_all(b"{\"at\":3,\"pha")
            .unwrap();

        let phases: Vec<_> = log.read().into_iter().map(|e| (e.at, e.phase)).collect();
        assert_eq!(phases, [(1, Phase::Start), (2, Phase::Working)]);
    }

    #[test]
    fn pruning_keeps_the_last_90_days() {
        let dir = tempdir().unwrap();
        let log = ActivityLog::new(dir.path().join("activity.jsonl"));
        let now = 200 * 86_400_000;
        log.append(now - KEPT_MS - 1, "a", Phase::Working).unwrap();
        log.append(now - 1, "a", Phase::Idle).unwrap();

        log.prune(now).unwrap();
        log.prune(now).unwrap();

        let events = log.read();
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].phase, Phase::Idle);
    }
}
