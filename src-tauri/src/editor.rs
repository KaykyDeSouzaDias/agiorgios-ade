//! "Open in VS Code" for a session's worktree. Errors are short codes the frontend translates.

use std::path::{Path, PathBuf};
use std::process::Command;

/// Characters `cmd.exe` would read as syntax if a path went through it.
fn cmd_safe(path: &str) -> bool {
    !path.chars().any(|c| "&|^<>%!\"\r\n".contains(c))
}

/// Where the VS Code installers put `Code.exe` on Windows (user install, then system install).
fn installed_code_exe() -> Option<PathBuf> {
    let user = std::env::var_os("LOCALAPPDATA").map(|p| PathBuf::from(p).join("Programs"));
    let system = std::env::var_os("ProgramFiles").map(PathBuf::from);
    [user, system]
        .into_iter()
        .flatten()
        .map(|dir| dir.join("Microsoft VS Code").join("Code.exe"))
        .find(|exe| exe.is_file())
}

fn launch(mut command: Command) -> Result<(), String> {
    crate::proc::no_window(&mut command);
    command
        .spawn()
        .map(|_| ())
        .map_err(|_| "vscode-not-found".to_string())
}

#[cfg(windows)]
pub fn open_in_vscode(path: &Path) -> Result<(), String> {
    if let Some(exe) = installed_code_exe() {
        let mut command = Command::new(exe);
        command.arg(path);
        return launch(command);
    }
    // `code` is a .cmd shim on PATH; it can only be started through cmd.exe, so refuse paths with
    // characters cmd would interpret.
    if !cmd_safe(&path.to_string_lossy()) {
        return Err("vscode-not-found".into());
    }
    let mut command = Command::new("cmd");
    command.args(["/C", "code"]).arg(path);
    launch(command)
}

#[cfg(not(windows))]
pub fn open_in_vscode(path: &Path) -> Result<(), String> {
    let _ = installed_code_exe;
    let mut command = Command::new("code");
    command.arg(path);
    launch(command)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_paths_cmd_would_interpret() {
        assert!(cmd_safe(r"C:\Users\ana\AppData\wt\work\api-feat-x"));
        assert!(!cmd_safe(r"C:\Users\a&b\wt"));
        assert!(!cmd_safe(r"C:\100%\wt"));
    }

    #[test]
    fn a_missing_editor_is_a_short_code() {
        assert_eq!(
            launch(Command::new("agiorgios-no-such-binary")),
            Err("vscode-not-found".to_string())
        );
    }
}
