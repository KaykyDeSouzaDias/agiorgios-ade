//! Running child processes: no console window on Windows, a timeout that kills the whole process
//! tree, and a cap on captured output so a chatty command cannot grow memory without bound.

use std::io::Read;
use std::process::{Command, Stdio};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

/// `CREATE_NO_WINDOW`: a GUI app spawning a console program must not flash a console window.
#[cfg(windows)]
pub fn no_window(command: &mut Command) -> &mut Command {
    use std::os::windows::process::CommandExt;
    command.creation_flags(0x0800_0000)
}

#[cfg(not(windows))]
pub fn no_window(command: &mut Command) -> &mut Command {
    command
}

#[derive(Debug)]
pub struct Captured {
    pub success: bool,
    /// Human-readable exit status, e.g. "exit code: 3".
    pub status: String,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Debug, PartialEq)]
pub enum RunError {
    Spawn(String),
    TimedOut,
}

fn drain(mut pipe: impl Read + Send + 'static, cap: usize) -> JoinHandle<Vec<u8>> {
    thread::spawn(move || {
        let mut kept = Vec::new();
        let mut chunk = [0u8; 8192];
        while let Ok(n) = pipe.read(&mut chunk) {
            if n == 0 {
                break;
            }
            let room = cap.saturating_sub(kept.len());
            kept.extend_from_slice(&chunk[..n.min(room)]);
        }
        kept
    })
}

#[cfg(windows)]
fn kill_tree(child: &mut std::process::Child) {
    let mut taskkill = Command::new("taskkill");
    taskkill.args(["/PID", &child.id().to_string(), "/T", "/F"]);
    let _ = no_window(&mut taskkill).output();
    let _ = child.kill();
}

#[cfg(not(windows))]
fn kill_tree(child: &mut std::process::Child) {
    let _ = child.kill();
}

/// Runs `command` to completion, killing its process tree after `timeout`. At most `cap` bytes of
/// each of stdout and stderr are kept.
pub fn run(mut command: Command, timeout: Duration, cap: usize) -> Result<Captured, RunError> {
    no_window(&mut command);
    let mut child = command
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| RunError::Spawn(e.to_string()))?;
    let out = child.stdout.take().map(|p| drain(p, cap));
    let err = child.stderr.take().map(|p| drain(p, cap));
    let deadline = Instant::now() + timeout;
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) if Instant::now() < deadline => thread::sleep(Duration::from_millis(20)),
            Ok(None) => {
                kill_tree(&mut child);
                let _ = child.wait();
                // The reader threads are left to finish on their own: a grandchild that escaped
                // could keep a pipe open forever, and we must not wait for it.
                return Err(RunError::TimedOut);
            }
            Err(e) => return Err(RunError::Spawn(e.to_string())),
        }
    };
    let text = |handle: Option<JoinHandle<Vec<u8>>>| {
        let bytes = handle.and_then(|h| h.join().ok()).unwrap_or_default();
        String::from_utf8_lossy(&bytes).into_owned()
    };
    Ok(Captured {
        success: status.success(),
        status: status.to_string(),
        stdout: text(out),
        stderr: text(err),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn git_version() -> Command {
        let mut command = Command::new("git");
        command.arg("--version");
        command
    }

    #[test]
    fn captures_output_and_status() {
        let out = run(git_version(), Duration::from_secs(30), 1024).unwrap();
        assert!(out.success);
        assert!(out.stdout.starts_with("git version"));
    }

    #[test]
    fn caps_captured_output() {
        let out = run(git_version(), Duration::from_secs(30), 3).unwrap();
        assert_eq!(out.stdout, "git");
    }

    #[test]
    fn reports_a_program_that_cannot_start() {
        let missing = Command::new("agiorgios-no-such-program");
        assert!(matches!(
            run(missing, Duration::from_secs(5), 10),
            Err(RunError::Spawn(_))
        ));
    }
}
