//! What a terminal needs to report its job: the settings that register the hooks, the folder the
//! events go to, and the PowerShell integration.

use super::{EVENTS_VAR, HOOK_ARG, PANE_VAR, SETTINGS_VAR};
use portable_pty::CommandBuilder;
use serde_json::{Value, json};
use std::path::{Path, PathBuf};

/// The files of one run of the app. Per process, so two running copies do not read each other's events.
pub struct JobFiles {
    pub events: PathBuf,
    pub settings: PathBuf,
}

/// The environment of one terminal.
pub struct PaneEnv<'a> {
    pub pane: &'a str,
    pub files: &'a JobFiles,
}

/// Every hook the app listens to; `matcher` narrows the tool events.
fn settings(exe: &Path) -> Value {
    let hook = |matcher: Option<&str>| {
        let mut entry = json!({ "hooks": [{
            "type": "command",
            "command": exe.to_string_lossy(),
            "args": [HOOK_ARG],
            "timeout": 5,
        }] });
        if let Some(matcher) = matcher {
            entry["matcher"] = json!(matcher);
        }
        json!([entry])
    };
    let mut hooks = serde_json::Map::new();
    for event in [
        "SessionStart",
        "UserPromptSubmit",
        "PostToolUse",
        "PostToolUseFailure",
        "PermissionRequest",
        "Notification",
        "Stop",
        "StopFailure",
        "Interrupt",
        "SessionEnd",
    ] {
        hooks.insert(event.into(), hook(None));
    }
    hooks.insert(
        "PreToolUse".into(),
        hook(Some("AskUserQuestion|ExitPlanMode")),
    );
    json!({ "hooks": hooks })
}

impl JobFiles {
    /// Creates `<root>/<pid>` with an empty events folder and the settings pointing at `exe`.
    pub fn create(root: &Path, exe: &Path) -> std::io::Result<Self> {
        let dir = root.join(std::process::id().to_string());
        let _ = std::fs::remove_dir_all(&dir);
        let events = dir.join("events");
        std::fs::create_dir_all(&events)?;
        let file = dir.join("hooks.json");
        std::fs::write(&file, serde_json::to_vec_pretty(&settings(exe))?)?;
        Ok(Self {
            events,
            settings: file,
        })
    }
}

/// Puts the job variables in the shell and, on Windows, loads the integration after the profile.
pub fn shell_integration(command: &mut CommandBuilder, env: &PaneEnv<'_>) {
    command.env(PANE_VAR, env.pane);
    command.env(EVENTS_VAR, &env.files.events);
    command.env(SETTINGS_VAR, &env.files.settings);
    if cfg!(windows) {
        command.args(["-NoExit", "-Command", include_str!("shell.ps1")]);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn the_settings_run_this_executable_as_the_hook() {
        let dir = tempdir().unwrap();
        let files = JobFiles::create(dir.path(), Path::new("C:\\app\\agiorgios.exe")).unwrap();
        assert!(files.events.is_dir());
        let settings: Value =
            serde_json::from_slice(&std::fs::read(&files.settings).unwrap()).unwrap();
        let stop = &settings["hooks"]["Stop"][0]["hooks"][0];
        assert_eq!(stop["command"], "C:\\app\\agiorgios.exe");
        assert_eq!(stop["args"][0], HOOK_ARG);
        assert_eq!(
            settings["hooks"]["PreToolUse"][0]["matcher"],
            "AskUserQuestion|ExitPlanMode"
        );
    }

    /// The real shell: a typed command is announced, and so is its end with the exit code.
    #[cfg(windows)]
    #[test]
    fn powershell_reports_the_start_and_the_end_of_a_command() {
        use crate::pty::{PtyManager, default_shell};
        use std::sync::mpsc;
        use std::time::{Duration, Instant};

        let dir = tempdir().unwrap();
        let files = JobFiles::create(dir.path(), Path::new("agiorgios.exe")).unwrap();
        let mut command = default_shell();
        command.arg("-NoProfile");
        command.cwd(dir.path());
        shell_integration(
            &mut command,
            &PaneEnv {
                pane: "s:shell",
                files: &files,
            },
        );

        let (tx, rx) = mpsc::channel();
        let manager = PtyManager::default();
        let id = manager
            .spawn(command, 120, 30, move |_, text| {
                let _ = tx.send(text);
            })
            .unwrap();

        let mut output = String::new();
        let mut answered = false;
        let mut typed = false;
        let until = Instant::now() + Duration::from_secs(60);
        while !output.contains("]6973;done;7") {
            assert!(Instant::now() < until, "no report, got: {output:?}");
            if let Ok(text) = rx.recv_timeout(Duration::from_millis(200)) {
                output.push_str(&text);
            }
            if !answered && output.contains("[6n") {
                manager.write(&id, "\x1b[1;1R").unwrap();
                answered = true;
            }
            if !typed && output.contains("]6973;done;0") {
                std::thread::sleep(Duration::from_millis(500)); // PSReadLine is starting to read
                manager.write(&id, "cmd /c exit 7\r").unwrap();
                typed = true;
            }
        }
        manager.kill(&id).unwrap();
        assert!(
            output.contains("]6973;start;cmd%20%2Fc%20exit%207"),
            "{output:?}"
        );
    }
}
