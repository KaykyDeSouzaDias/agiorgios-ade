//! The only surface exposed to the frontend. Keep it thin: validate, delegate, map errors to strings.

use crate::git::diff::{self, ChangedFile, DiffError, FileDiff};
use crate::pty::{PtyManager, default_shell};
use serde::Serialize;
use std::path::Path;
use tauri::{AppHandle, Emitter, State};

#[derive(Clone, Serialize)]
struct PtyDataEvent {
    id: String,
    data: String,
}

#[tauri::command]
pub fn pty_spawn(
    app: AppHandle,
    manager: State<'_, PtyManager>,
    cwd: Option<String>,
    cols: u16,
    rows: u16,
) -> Result<String, String> {
    let mut command = default_shell();
    match cwd {
        Some(dir) => command.cwd(dir),
        None => {
            if let Some(home) = std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" })
            {
                command.cwd(home);
            }
        }
    }
    manager.spawn(command, cols, rows, move |id, data| {
        let _ = app.emit(
            "pty-data",
            PtyDataEvent {
                id: id.to_string(),
                data,
            },
        );
    })
}

#[tauri::command]
pub fn pty_write(manager: State<'_, PtyManager>, id: String, data: String) -> Result<(), String> {
    manager.write(&id, &data)
}

#[tauri::command]
pub fn pty_resize(
    manager: State<'_, PtyManager>,
    id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    manager.resize(&id, cols, rows)
}

#[tauri::command]
pub fn pty_kill(manager: State<'_, PtyManager>, id: String) -> Result<(), String> {
    manager.kill(&id)
}

// Diff Panel: read-only. Each call runs on a blocking thread so polling never stalls the UI.

async fn blocking_diff<T: Send + 'static>(
    job: impl FnOnce() -> Result<T, DiffError> + Send + 'static,
) -> Result<T, DiffError> {
    tauri::async_runtime::spawn_blocking(job)
        .await
        .map_err(|e| DiffError::Git(format!("diff task failed: {e}")))?
}

#[tauri::command]
pub async fn diff_changed_files(worktree: String) -> Result<Vec<ChangedFile>, DiffError> {
    blocking_diff(move || diff::changed_files(Path::new(&worktree))).await
}

#[tauri::command]
pub async fn diff_file(
    worktree: String,
    path: String,
    old_path: Option<String>,
) -> Result<FileDiff, DiffError> {
    blocking_diff(move || diff::file_diff(Path::new(&worktree), &path, old_path.as_deref())).await
}

#[tauri::command]
pub async fn diff_fingerprint(worktree: String) -> Result<String, DiffError> {
    blocking_diff(move || diff::fingerprint(Path::new(&worktree))).await
}
