//! The only surface exposed to the frontend. Keep it thin: validate, delegate, map errors to strings.

use crate::git::diff::{self, ChangedFile, DiffError, FileDiff};
use crate::pty::{PtyManager, default_shell};
use crate::store::{
    NewSession, NewWorkspace, Session, SessionPatch, Store, StoreData, StoreError, Workspace,
    WorkspacePatch,
};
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

// --- store: workspaces and sessions (one block, to ease merges) -------------------------------

#[tauri::command]
pub fn store_snapshot(store: State<'_, Store>) -> Result<StoreData, StoreError> {
    store.snapshot()
}

#[tauri::command]
pub fn store_create_workspace(
    store: State<'_, Store>,
    input: NewWorkspace,
) -> Result<Workspace, StoreError> {
    store.create_workspace(input)
}

#[tauri::command]
pub fn store_update_workspace(
    store: State<'_, Store>,
    id: String,
    patch: WorkspacePatch,
) -> Result<Workspace, StoreError> {
    store.update_workspace(&id, patch)
}

#[tauri::command]
pub fn store_delete_workspace(store: State<'_, Store>, id: String) -> Result<(), StoreError> {
    store.delete_workspace(&id)
}

#[tauri::command]
pub fn store_create_session(
    store: State<'_, Store>,
    input: NewSession,
) -> Result<Session, StoreError> {
    store.create_session(input)
}

#[tauri::command]
pub fn store_update_session(
    store: State<'_, Store>,
    id: String,
    patch: SessionPatch,
) -> Result<Session, StoreError> {
    store.update_session(&id, patch)
}

#[tauri::command]
pub fn store_delete_session(store: State<'_, Store>, id: String) -> Result<(), StoreError> {
    store.delete_session(&id)
}

#[tauri::command]
pub fn store_worktree_path(
    store: State<'_, Store>,
    session_id: String,
) -> Result<String, StoreError> {
    store
        .worktree_path(&session_id)
        .map(|p| p.display().to_string())
}
