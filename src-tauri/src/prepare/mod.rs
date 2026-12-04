//! The per-repo preparation command: runs inside a freshly recreated worktree to bring back what git
//! does not track (`pnpm install`, copying `.env` from the main repo).
//!
//! This is the one place that runs a shell string, because the command is a shell command the user
//! typed. It must only ever come from the user's own saved preset (app data), never from a file inside
//! the repo, otherwise cloning a malicious repo would run its code on Resume.

use std::path::Path;
use std::process::Command;

/// Environment variable with the path of the main repo (the one that stays on its base branch).
pub const REPO_ENV: &str = "AGIORGIOS_REPO";

#[derive(Debug)]
pub struct PrepareError(pub String);

#[cfg(windows)]
fn shell(command: &str) -> Command {
    let mut cmd = Command::new("powershell.exe");
    cmd.args(["-NoProfile", "-NonInteractive", "-Command", command]);
    cmd
}

#[cfg(not(windows))]
fn shell(command: &str) -> Command {
    let mut cmd = Command::new("sh");
    cmd.args(["-c", command]);
    cmd
}

/// Runs `command` in `worktree` with `AGIORGIOS_REPO` set to `main_repo`. An empty command is a no-op.
/// Returns combined output; a non-zero exit becomes an error carrying that output.
pub fn run(worktree: &Path, main_repo: &Path, command: &str) -> Result<String, PrepareError> {
    if command.trim().is_empty() {
        return Ok(String::new());
    }
    let output = shell(command)
        .current_dir(worktree)
        .env(REPO_ENV, main_repo)
        .output()
        .map_err(|e| PrepareError(format!("could not start the preparation command: {e}")))?;
    let text = format!(
        "{}{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
    if output.status.success() {
        Ok(text)
    } else {
        Err(PrepareError(format!(
            "preparation command failed ({}): {}",
            output.status,
            text.trim()
        )))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use tempfile::TempDir;

    #[cfg(windows)]
    const COPY_ENV: &str = "Copy-Item (Join-Path $env:AGIORGIOS_REPO '.env') .env";
    #[cfg(not(windows))]
    const COPY_ENV: &str = "cp \"$AGIORGIOS_REPO/.env\" .env";
    #[cfg(windows)]
    const FAIL: &str = "[Console]::Error.WriteLine('boom'); exit 3";
    #[cfg(not(windows))]
    const FAIL: &str = "echo boom >&2; exit 3";

    #[test]
    fn brings_back_the_env_file_from_the_main_repo_into_the_worktree() {
        let repo = TempDir::new().unwrap();
        let worktree = TempDir::new().unwrap();
        fs::write(repo.path().join(".env"), "SECRET=1").unwrap();

        run(worktree.path(), repo.path(), COPY_ENV).unwrap();

        assert_eq!(
            fs::read_to_string(worktree.path().join(".env")).unwrap(),
            "SECRET=1"
        );
    }

    #[test]
    fn an_empty_command_does_nothing() {
        let dir = TempDir::new().unwrap();
        assert_eq!(run(dir.path(), dir.path(), "   ").unwrap(), "");
    }

    #[test]
    fn a_failing_command_reports_its_output_and_exit_status() {
        let dir = TempDir::new().unwrap();
        let error = run(dir.path(), dir.path(), FAIL).unwrap_err();
        assert!(error.0.contains("boom"), "{}", error.0);
        assert!(error.0.contains('3'), "{}", error.0);
    }
}
