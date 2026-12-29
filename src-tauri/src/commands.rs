//! The only surface exposed to the frontend. Keep it thin: validate, delegate, map errors to strings.

use crate::git;
use crate::git::convert::{ConvertPreview, ConvertRequest, ConvertResult};
use crate::git::diff::{self, ChangedFile, DiffError, FileDiff};
use crate::git::folder::FolderGit;
use crate::git::funnel::{
    FunnelError, NewSessionRequest, NewSessionResult, ResumeRequest, ResumeResult,
};
use crate::git::save::{HealthRequest, SaveError, SaveRequest, SaveResult, SessionHealth};
use crate::git::worktrees::{self, BranchList};
use crate::insights::activity::{self, ActivityEvent, ActivityLog, Phase};
use crate::insights::{self, WorkspaceInsights};
use crate::jobs::{JobFiles, PaneEnv, shell_integration};
use crate::pty::{PtyManager, default_shell};
use crate::store::{
    Conversation, ConversationPatch, ConvertTarget, NewConversation, NewSession, NewWorkspace,
    Session, SessionPatch, Store, StoreData, StoreError, Workspace, WorkspacePatch,
};
use serde::Serialize;
use std::path::Path;
use tauri::{AppHandle, Emitter, Manager, State};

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
    pane: Option<String>,
) -> Result<String, String> {
    let mut command = default_shell();
    if let (Some(pane), Some(files)) = (&pane, app.try_state::<JobFiles>()) {
        shell_integration(
            &mut command,
            &PaneEnv {
                pane,
                files: &files,
            },
        );
    }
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

// --- Session git flow. Git is blocking (and Save sleeps between retries), so each command runs on
// a blocking thread instead of the UI thread.

async fn blocking<T, E>(
    work: impl FnOnce() -> Result<T, E> + Send + 'static,
    join_error: impl FnOnce(String) -> E,
) -> Result<T, E>
where
    T: Send + 'static,
    E: Send + 'static,
{
    tauri::async_runtime::spawn_blocking(work)
        .await
        .unwrap_or_else(|e| Err(join_error(e.to_string())))
}

#[tauri::command]
pub async fn new_session(
    store: State<'_, Store>,
    mut request: NewSessionRequest,
) -> Result<NewSessionResult, FunnelError> {
    request.root = store.root().to_path_buf();
    blocking(
        move || git::funnel::new_session(&request),
        |message| FunnelError::Git { message },
    )
    .await
}

#[tauri::command]
pub async fn resume_session(
    store: State<'_, Store>,
    mut request: ResumeRequest,
) -> Result<ResumeResult, FunnelError> {
    request.root = store.root().to_path_buf();
    blocking(
        move || git::funnel::resume_session(&request),
        |message| FunnelError::Git { message },
    )
    .await
}

/// Local branches of a repo folder, for the New session form.
#[tauri::command]
pub async fn git_branches(repo: String) -> Result<BranchList, FunnelError> {
    blocking(
        move || worktrees::branch_list(Path::new(&repo)).map_err(FunnelError::from),
        |message| FunnelError::Git { message },
    )
    .await
}

/// Git-ignored files and folders of a repo, which New session can copy into the worktree.
#[tauri::command]
pub async fn repo_ignored_files(repo: String) -> Result<Vec<String>, FunnelError> {
    blocking(
        move || git::ignored_copy::copyable(Path::new(&repo)).map_err(FunnelError::from),
        |message| FunnelError::Git { message },
    )
    .await
}

/// Whether a conversation's folder has become a git repository (read-only). It takes the
/// conversation id, so only folders the user chose for a conversation can be asked about.
#[tauri::command]
pub async fn conversation_git_state(
    store: State<'_, Store>,
    conversation_id: String,
) -> Result<FolderGit, StoreError> {
    let folder = store.conversation_folder(&conversation_id)?;
    blocking(
        move || Ok(git::folder::folder_git_state(&folder)),
        |message| StoreError::Io { message },
    )
    .await
}

/// What the "Move to a session" dialog shows: the repository, its branches and the ignored files that
/// stay behind. Read-only; takes the conversation id, never a path.
#[tauri::command]
pub async fn conversation_convert_preview(
    store: State<'_, Store>,
    conversation_id: String,
) -> Result<ConvertPreview, FunnelError> {
    let folder = store
        .conversation_folder(&conversation_id)
        .map_err(|e| FunnelError::Git {
            message: format!("{e:?}"),
        })?;
    blocking(
        move || git::convert::preview(&folder),
        |message| FunnelError::Git { message },
    )
    .await
}

/// The git half of "Move to a session": branch, worktree and the folder's changes. The caller closes
/// the conversation's terminals first and records the session afterwards (`store_convert_conversation`).
#[tauri::command]
pub async fn conversation_convert(
    store: State<'_, Store>,
    conversation_id: String,
    mut request: ConvertRequest,
) -> Result<ConvertResult, FunnelError> {
    request.folder = store
        .conversation_folder(&conversation_id)
        .map_err(|e| FunnelError::Git {
            message: format!("{e:?}"),
        })?;
    request.root = store.root().to_path_buf();
    blocking(
        move || git::convert::convert(&request),
        |message| FunnelError::Git { message },
    )
    .await
}

/// What Save would delete along with the folder: git-ignored files and folders (`.env`, ...).
#[tauri::command]
pub async fn session_ignored_files(worktree: String) -> Result<Vec<String>, SaveError> {
    blocking(
        move || git::ignored_paths(Path::new(&worktree)).map_err(SaveError::from),
        |message| SaveError::Git { message },
    )
    .await
}

/// The caller should have closed the session's terminals; any that are left in the folder (a page
/// reload forgets them but not their processes) are killed here, before the folder is removed.
#[tauri::command]
pub async fn save_session(
    manager: State<'_, PtyManager>,
    request: SaveRequest,
) -> Result<SaveResult, SaveError> {
    manager
        .kill_in(&request.worktree.to_string_lossy())
        .map_err(|message| SaveError::Git { message })?;
    blocking(
        move || git::save::save_session(&request),
        |message| SaveError::Git { message },
    )
    .await
}

#[tauri::command]
pub async fn session_health(request: HealthRequest) -> Result<SessionHealth, SaveError> {
    blocking(
        move || git::save::session_health(&request).map_err(SaveError::from),
        |message| SaveError::Git { message },
    )
    .await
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
pub fn store_create_conversation(
    store: State<'_, Store>,
    input: NewConversation,
) -> Result<Conversation, StoreError> {
    store.create_conversation(input)
}

#[tauri::command]
pub fn store_update_conversation(
    store: State<'_, Store>,
    id: String,
    patch: ConversationPatch,
) -> Result<Conversation, StoreError> {
    store.update_conversation(&id, patch)
}

#[tauri::command]
pub fn store_delete_conversation(store: State<'_, Store>, id: String) -> Result<(), StoreError> {
    store.delete_conversation(&id)
}

#[tauri::command]
pub fn store_convert_conversation(
    store: State<'_, Store>,
    id: String,
    target: ConvertTarget,
) -> Result<Session, StoreError> {
    store.convert_conversation(&id, target)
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

#[tauri::command]
pub fn store_preview_worktree(
    store: State<'_, Store>,
    workspace_id: String,
    repo: String,
    branch: String,
) -> Result<String, StoreError> {
    store
        .preview_worktree_path(&workspace_id, &repo, &branch)
        .map(|p| p.display().to_string())
}

/// Commits and Claude token usage of a workspace's sessions since `since_ms` (ADR 0020). It takes
/// ids, never paths: only the app's own sessions and their transcripts are read.
#[tauri::command]
pub async fn workspace_insights(
    store: State<'_, Store>,
    workspace_id: String,
    since_ms: f64,
) -> Result<WorkspaceInsights, StoreError> {
    let sources = insights::sources(&store, &workspace_id)?;
    // A negative or fractional time just means "from the start".
    let since = since_ms.max(0.0) as i64;
    tauri::async_runtime::spawn_blocking(move || insights::collect(&sources, since))
        .await
        .map_err(StoreError::io)
}

/// Notes that a terminal started or stopped working or waiting (ADR 0020).
#[tauri::command]
pub fn activity_record(
    log: State<'_, ActivityLog>,
    pane: String,
    phase: Phase,
) -> Result<(), String> {
    log.append(activity::now_ms(), &pane, phase)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn activity_events(log: State<'_, ActivityLog>) -> Vec<ActivityEvent> {
    log.read()
}

/// Resident memory of the app and the processes it started, in bytes (for the status bar).
#[tauri::command]
pub async fn app_memory() -> Result<u64, String> {
    tauri::async_runtime::spawn_blocking(crate::memory::app_memory_bytes)
        .await
        .map_err(|e| e.to_string())
}

/// Opens the session's worktree in VS Code. It takes the session id, not a path, so the frontend
/// can only open folders the app itself created.
#[tauri::command]
pub fn open_in_vscode(store: State<'_, Store>, session_id: String) -> Result<(), String> {
    let path = store
        .worktree_path(&session_id)
        .map_err(|e| format!("{e:?}"))?;
    if !path.is_dir() {
        return Err("worktree-missing".into());
    }
    crate::editor::open_in_vscode(&path)
}

/// Shows the session's folder in the file manager (like `explorer .`), so the user can delete by
/// hand what Save would not. Takes the session id, so only folders the app created can be opened.
#[tauri::command]
pub fn reveal_session_folder(store: State<'_, Store>, session_id: String) -> Result<(), String> {
    let path = store
        .worktree_path(&session_id)
        .map_err(|e| format!("{e:?}"))?;
    if !path.is_dir() {
        return Err("worktree-missing".into());
    }
    crate::reveal::reveal_folder(&path)
}

/// Whether Claude Code has saved a transcript for this conversation id (so `--resume` can work).
#[tauri::command]
pub async fn claude_conversation_exists(id: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || crate::claude::conversation_exists(&id))
        .await
        .map_err(|e| e.to_string())
}

/// Ids of the Claude Code conversations started in `cwd` since `since_ms`, oldest first. A terminal
/// where the user typed `claude` by hand never prints its id, so Save finds it from the transcripts.
#[tauri::command]
pub async fn claude_conversations_since(cwd: String, since_ms: f64) -> Result<Vec<String>, String> {
    // JavaScript numbers are doubles; a negative or fractional time just means "from the start".
    let since = since_ms.max(0.0) as u128;
    tauri::async_runtime::spawn_blocking(move || crate::claude::conversations_since(&cwd, since))
        .await
        .map_err(|e| e.to_string())
}
