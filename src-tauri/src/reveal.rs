//! "Show in the file manager" for a session's folder: what the user needs when Save leaves files
//! behind that the app refuses to delete. The frontend passes a session id, never a path.

use std::path::Path;
use std::process::Command;

#[cfg(windows)]
const FILE_MANAGER: &str = "explorer";
#[cfg(target_os = "macos")]
const FILE_MANAGER: &str = "open";
#[cfg(all(not(windows), not(target_os = "macos")))]
const FILE_MANAGER: &str = "xdg-open";

/// Opens `path` in the system file manager. The path is one argument, never a shell string.
pub fn reveal_folder(path: &Path) -> Result<(), String> {
    let mut command = Command::new(FILE_MANAGER);
    command.arg(path);
    crate::proc::no_window(&mut command);
    command
        .spawn()
        .map(|_| ())
        .map_err(|_| "file-manager-not-found".to_string())
}
