//! The store: every operation loads the file, applies one change and writes it back atomically.
//! The file is small (references only), so there is no in-memory cache to drift from disk.

use super::error::StoreError;
use super::file;
use super::model::*;
use super::paths::{branch_key, repo_key, unique_slug, worktree_path};
use super::validate;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

const FILE_NAME: &str = "store.json";

pub(super) fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as i64)
}

pub(super) fn new_id(prefix: &str) -> String {
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_nanos());
    let n = COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("{prefix}-{nanos:x}-{n:x}")
}

pub struct Store {
    dir: PathBuf,
    lock: Mutex<()>,
}

impl Store {
    /// `dir` is the app data directory; it is created on first write.
    pub fn new(dir: PathBuf) -> Self {
        Self {
            dir,
            lock: Mutex::new(()),
        }
    }

    /// The app data directory: worktrees live under `<root>\wt`.
    pub fn root(&self) -> &Path {
        &self.dir
    }

    fn path(&self) -> PathBuf {
        self.dir.join(FILE_NAME)
    }

    pub(super) fn read<T>(
        &self,
        f: impl FnOnce(&StoreData) -> Result<T, StoreError>,
    ) -> Result<T, StoreError> {
        let _guard = self.lock.lock().unwrap_or_else(|e| e.into_inner());
        f(&file::read(&self.path())?)
    }

    /// Writes only when `f` succeeds.
    pub(super) fn mutate<T>(
        &self,
        f: impl FnOnce(&mut StoreData) -> Result<T, StoreError>,
    ) -> Result<T, StoreError> {
        let _guard = self.lock.lock().unwrap_or_else(|e| e.into_inner());
        let mut data = file::read(&self.path())?;
        let out = f(&mut data)?;
        file::write(&self.path(), &data)?;
        Ok(out)
    }

    pub fn snapshot(&self) -> Result<StoreData, StoreError> {
        self.read(|data| Ok(data.clone()))
    }

    pub fn create_workspace(&self, input: NewWorkspace) -> Result<Workspace, StoreError> {
        let name = validate::required("name", &input.name)?;
        let presets = validate::presets(input.presets)?;
        self.mutate(|data| {
            let taken: Vec<String> = data.workspaces.iter().map(|w| w.slug.clone()).collect();
            let workspace = Workspace {
                id: new_id("ws"),
                slug: unique_slug(&name, &taken),
                name,
                rule: input.rule,
                presets,
            };
            data.workspaces.push(workspace.clone());
            Ok(workspace)
        })
    }

    pub fn update_workspace(
        &self,
        id: &str,
        patch: WorkspacePatch,
    ) -> Result<Workspace, StoreError> {
        let name = patch
            .name
            .map(|n| validate::required("name", &n))
            .transpose()?;
        let presets = patch.presets.map(validate::presets).transpose()?;
        self.mutate(|data| {
            let ws = find_workspace(data, id)?;
            if let Some(name) = name {
                ws.name = name;
            }
            if let Some(rule) = patch.rule {
                ws.rule = rule;
            }
            if let Some(presets) = presets {
                ws.presets = presets;
            }
            Ok(ws.clone())
        })
    }

    pub fn delete_workspace(&self, id: &str) -> Result<(), StoreError> {
        self.mutate(|data| {
            find_workspace(data, id)?;
            let count = data
                .sessions
                .iter()
                .filter(|s| s.workspace_id == id)
                .count();
            if count > 0 {
                return Err(StoreError::WorkspaceNotEmpty {
                    session_count: count,
                });
            }
            data.workspaces.retain(|w| w.id != id);
            Ok(())
        })
    }

    pub fn create_session(&self, input: NewSession) -> Result<Session, StoreError> {
        let name = validate::required("name", &input.name)?;
        let repo = validate::required("repo", &input.repo)?;
        let branch = validate::branch("branch", &input.branch)?;
        let base_branch = validate::branch("baseBranch", &input.base_branch)?;
        self.mutate(|data| {
            find_workspace(data, &input.workspace_id)?;
            ensure_branch_free(data, &repo, &branch)?;
            let now = now_ms();
            let session = Session {
                id: new_id("s"),
                workspace_id: input.workspace_id,
                name,
                repo,
                branch,
                base_branch,
                subdir: String::new(),
                status: SessionStatus::Active,
                conversations: Vec::new(),
                panes: Vec::new(),
                layout: String::new(),
                notes: String::new(),
                created_at: now,
                updated_at: now,
                saved_at: None,
            };
            data.sessions.push(session.clone());
            Ok(session)
        })
    }

    pub fn update_session(&self, id: &str, patch: SessionPatch) -> Result<Session, StoreError> {
        let name = patch
            .name
            .map(|n| validate::required("name", &n))
            .transpose()?;
        if let Some(refs) = &patch.conversations {
            validate::conversations(refs)?;
        }
        self.mutate(|data| {
            let session = data
                .sessions
                .iter_mut()
                .find(|s| s.id == id)
                .ok_or_else(|| StoreError::not_found("session", id))?;
            if let Some(name) = name {
                session.name = name;
            }
            if let Some(status) = patch.status {
                session.saved_at = match status {
                    SessionStatus::Active => None,
                    // Saving a saved session again keeps the first date.
                    SessionStatus::Saved => session.saved_at.or_else(|| Some(now_ms())),
                };
                session.status = status;
            }
            if let Some(conversations) = patch.conversations {
                session.conversations = conversations;
            }
            if let Some(panes) = patch.panes {
                session.panes = panes;
            }
            if let Some(layout) = patch.layout {
                session.layout = layout;
            }
            if let Some(notes) = patch.notes {
                session.notes = notes;
            }
            session.updated_at = now_ms();
            Ok(session.clone())
        })
    }

    /// Forgets the session; the branch and its commits stay in git.
    pub fn delete_session(&self, id: &str) -> Result<(), StoreError> {
        self.mutate(|data| {
            let before = data.sessions.len();
            data.sessions.retain(|s| s.id != id);
            if data.sessions.len() == before {
                return Err(StoreError::not_found("session", id));
            }
            Ok(())
        })
    }

    /// A conversation in a plain folder (ADR 0017). The folder must exist; the name defaults to its name.
    pub fn create_conversation(&self, input: NewConversation) -> Result<Conversation, StoreError> {
        let folder = validate::required("folder", &input.folder)?;
        if !Path::new(&folder).is_dir() {
            return Err(StoreError::invalid("folder", "not an existing folder"));
        }
        let name = match input
            .name
            .as_deref()
            .map(str::trim)
            .filter(|n| !n.is_empty())
        {
            Some(name) => name.to_string(),
            None => folder_name(&folder),
        };
        self.mutate(|data| {
            let now = now_ms();
            let conversation = Conversation {
                id: new_id("c"),
                name,
                folder,
                conversations: Vec::new(),
                panes: Vec::new(),
                layout: String::new(),
                notes: String::new(),
                git_prompt_dismissed: false,
                created_at: now,
                updated_at: now,
            };
            data.conversations.push(conversation.clone());
            Ok(conversation)
        })
    }

    pub fn update_conversation(
        &self,
        id: &str,
        patch: ConversationPatch,
    ) -> Result<Conversation, StoreError> {
        let name = patch
            .name
            .map(|n| validate::required("name", &n))
            .transpose()?;
        if let Some(refs) = &patch.conversations {
            validate::conversations(refs)?;
        }
        self.mutate(|data| {
            let conversation = data
                .conversations
                .iter_mut()
                .find(|c| c.id == id)
                .ok_or_else(|| StoreError::not_found("conversation", id))?;
            if let Some(name) = name {
                conversation.name = name;
            }
            if let Some(conversations) = patch.conversations {
                conversation.conversations = conversations;
            }
            if let Some(panes) = patch.panes {
                conversation.panes = panes;
            }
            if let Some(layout) = patch.layout {
                conversation.layout = layout;
            }
            if let Some(notes) = patch.notes {
                conversation.notes = notes;
            }
            if let Some(dismissed) = patch.git_prompt_dismissed {
                conversation.git_prompt_dismissed = dismissed;
            }
            conversation.updated_at = now_ms();
            Ok(conversation.clone())
        })
    }

    /// The folder of a conversation, so commands take the id and never a path from the frontend.
    pub fn conversation_folder(&self, id: &str) -> Result<PathBuf, StoreError> {
        self.read(|data| {
            data.conversations
                .iter()
                .find(|c| c.id == id)
                .map(|c| PathBuf::from(&c.folder))
                .ok_or_else(|| StoreError::not_found("conversation", id))
        })
    }

    /// Forgets the conversation; the folder is never touched.
    pub fn delete_conversation(&self, id: &str) -> Result<(), StoreError> {
        self.mutate(|data| {
            let before = data.conversations.len();
            data.conversations.retain(|c| c.id != id);
            if data.conversations.len() == before {
                return Err(StoreError::not_found("conversation", id));
            }
            Ok(())
        })
    }

    /// Where a session of `workspace_id` on `repo` and `branch` would put its worktree, for the
    /// New session form to preview.
    pub fn preview_worktree_path(
        &self,
        workspace_id: &str,
        repo: &str,
        branch: &str,
    ) -> Result<PathBuf, StoreError> {
        self.read(|data| {
            let ws = data
                .workspaces
                .iter()
                .find(|w| w.id == workspace_id)
                .ok_or_else(|| StoreError::not_found("workspace", workspace_id))?;
            Ok(worktree_path(&self.dir, &ws.slug, repo, branch))
        })
    }

    /// Where the session's worktree lives (or will live): `<data dir>\wt\<workspace>\<repo>-<branch>`.
    pub fn worktree_path(&self, session_id: &str) -> Result<PathBuf, StoreError> {
        self.read(|data| {
            let session = data
                .sessions
                .iter()
                .find(|s| s.id == session_id)
                .ok_or_else(|| StoreError::not_found("session", session_id))?;
            let ws = data
                .workspaces
                .iter()
                .find(|w| w.id == session.workspace_id)
                .ok_or_else(|| StoreError::not_found("workspace", &session.workspace_id))?;
            Ok(worktree_path(
                &self.dir,
                &ws.slug,
                &session.repo,
                &session.branch,
            ))
        })
    }
}

/// The last component of a folder path, or the whole path when it has none (a drive root).
fn folder_name(folder: &str) -> String {
    folder
        .split(['/', '\\'])
        .rfind(|part| !part.is_empty())
        .unwrap_or(folder)
        .to_string()
}

/// A branch has at most one session per repo (their worktree folder would be the same).
pub(super) fn ensure_branch_free(
    data: &StoreData,
    repo: &str,
    branch: &str,
) -> Result<(), StoreError> {
    let taken = data.sessions.iter().find(|s| {
        repo_key(&s.repo) == repo_key(repo) && branch_key(&s.branch) == branch_key(branch)
    });
    match taken {
        Some(existing) => Err(StoreError::BranchTaken {
            session_id: existing.id.clone(),
        }),
        None => Ok(()),
    }
}

pub(super) fn find_workspace<'a>(
    data: &'a mut StoreData,
    id: &str,
) -> Result<&'a mut Workspace, StoreError> {
    data.workspaces
        .iter_mut()
        .find(|w| w.id == id)
        .ok_or_else(|| StoreError::not_found("workspace", id))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::model::{PaneKind, PanePlace, PaneRef};
    use tempfile::{TempDir, tempdir};

    fn store() -> (TempDir, Store) {
        let dir = tempdir().unwrap();
        let store = Store::new(dir.path().to_path_buf());
        (dir, store)
    }

    fn new_ws(name: &str) -> NewWorkspace {
        NewWorkspace {
            name: name.into(),
            rule: WorkspaceRule::Careful,
            presets: vec![],
        }
    }

    #[test]
    fn the_save_time_is_kept_while_saved_and_cleared_on_resume() {
        let (_dir, store) = store();
        let ws = store.create_workspace(new_ws("Work")).unwrap();
        let session = store
            .create_session(new_session(&ws, r"C:\repo", "feature/x"))
            .unwrap();
        let set = |status| {
            let patch = SessionPatch {
                status: Some(status),
                ..Default::default()
            };
            store.update_session(&session.id, patch).unwrap()
        };

        assert_eq!(session.saved_at, None);
        let saved = set(SessionStatus::Saved);
        assert!(saved.saved_at.is_some());
        assert_eq!(set(SessionStatus::Saved).saved_at, saved.saved_at);
        assert_eq!(set(SessionStatus::Active).saved_at, None);
    }

    fn new_session(ws: &Workspace, repo: &str, branch: &str) -> NewSession {
        NewSession {
            workspace_id: ws.id.clone(),
            name: "task".into(),
            repo: repo.into(),
            branch: branch.into(),
            base_branch: "main".into(),
        }
    }

    #[test]
    fn data_survives_a_new_store_instance() {
        let (dir, store) = store();
        let ws = store.create_workspace(new_ws("Work")).unwrap();
        store
            .create_session(new_session(&ws, "C:\\api", "feat/x"))
            .unwrap();
        let reopened = Store::new(dir.path().to_path_buf()).snapshot().unwrap();
        assert_eq!(reopened.workspaces.len(), 1);
        assert_eq!(reopened.sessions[0].status, SessionStatus::Active);
        assert_eq!(reopened.schema_version, SCHEMA_VERSION);
    }

    #[test]
    fn workspace_update_validates_and_keeps_the_slug() {
        let (_d, store) = store();
        let ws = store.create_workspace(new_ws("Work")).unwrap();
        let patch = WorkspacePatch {
            name: Some("Job".into()),
            rule: Some(WorkspaceRule::Free),
            presets: Some(vec![Preset {
                name: "api".into(),
                path: "C:\\api".into(),
                preparation_command: Some("pnpm install".into()),
            }]),
        };
        let updated = store.update_workspace(&ws.id, patch).unwrap();
        assert_eq!(
            (updated.name.as_str(), updated.slug.as_str()),
            ("Job", "work")
        );
        assert_eq!(updated.rule, WorkspaceRule::Free);
        let blank = WorkspacePatch {
            name: Some(" ".into()),
            ..Default::default()
        };
        assert!(matches!(
            store.update_workspace(&ws.id, blank),
            Err(StoreError::Validation { .. })
        ));
        assert!(matches!(
            store.update_workspace("nope", WorkspacePatch::default()),
            Err(StoreError::NotFound { .. })
        ));
    }

    #[test]
    fn same_named_workspaces_get_distinct_slugs() {
        let (_d, store) = store();
        let a = store.create_workspace(new_ws("Work")).unwrap();
        let b = store.create_workspace(new_ws("work")).unwrap();
        assert_ne!(a.slug, b.slug);
    }

    #[test]
    fn a_session_needs_an_existing_workspace() {
        let (_d, store) = store();
        let ghost = Workspace {
            id: "ghost".into(),
            name: "x".into(),
            slug: "x".into(),
            rule: WorkspaceRule::Free,
            presets: vec![],
        };
        let err = store
            .create_session(new_session(&ghost, "C:\\api", "b"))
            .unwrap_err();
        assert!(matches!(err, StoreError::NotFound { .. }));
    }

    #[test]
    fn a_branch_has_at_most_one_session_per_repo() {
        let (_d, store) = store();
        let ws = store.create_workspace(new_ws("Work")).unwrap();
        let other = store.create_workspace(new_ws("Home")).unwrap();
        let first = store
            .create_session(new_session(&ws, "C:\\api", "feat/x"))
            .unwrap();
        // Even from another workspace, with different path spelling and a colliding folder name.
        for (w, repo, branch) in [(&other, "c:/API/", "feat/x"), (&ws, "C:\\api", "feat-x")] {
            let err = store
                .create_session(new_session(w, repo, branch))
                .unwrap_err();
            assert_eq!(
                err,
                StoreError::BranchTaken {
                    session_id: first.id.clone()
                }
            );
        }
        store
            .create_session(new_session(&ws, "C:\\web", "feat/x"))
            .unwrap();
        assert_eq!(store.snapshot().unwrap().sessions.len(), 2);
    }

    #[test]
    fn session_update_keeps_the_terminals_and_their_layout() {
        let (_d, store) = store();
        let ws = store.create_workspace(new_ws("Work")).unwrap();
        let s = store
            .create_session(new_session(&ws, "C:\\api", "b"))
            .unwrap();
        assert!(s.panes.is_empty() && s.layout.is_empty());
        let panes = vec![
            PaneRef {
                id: "s:claude".into(),
                kind: PaneKind::Claude,
                place: None,
            },
            PaneRef {
                id: "s:extra:1".into(),
                kind: PaneKind::Extra,
                place: Some(PanePlace::Repo),
            },
        ];
        let patch = SessionPatch {
            panes: Some(panes.clone()),
            layout: Some("{\"grid\":1}".into()),
            ..Default::default()
        };
        store.update_session(&s.id, patch).unwrap();
        // A later patch that does not mention them leaves them alone.
        let untouched = SessionPatch {
            notes: Some("n".into()),
            ..Default::default()
        };
        let again = store.update_session(&s.id, untouched).unwrap();
        assert_eq!(again.panes, panes);
        assert_eq!(again.layout, "{\"grid\":1}");
        let reread = store.snapshot().unwrap().sessions.remove(0);
        assert_eq!(reread.panes, panes);
    }

    #[test]
    fn session_update_stores_references_and_notes_only() {
        let (_d, store) = store();
        let ws = store.create_workspace(new_ws("Work")).unwrap();
        let s = store
            .create_session(new_session(&ws, "C:\\api", "b"))
            .unwrap();
        let patch = SessionPatch {
            status: Some(SessionStatus::Saved),
            notes: Some("todo".into()),
            conversations: Some(vec![ConversationRef {
                pane_id: "p1".into(),
                id: "abc".into(),
                kind: ConversationKind::Codex,
            }]),
            ..Default::default()
        };
        let updated = store.update_session(&s.id, patch).unwrap();
        assert_eq!(updated.status, SessionStatus::Saved);
        assert_eq!(updated.conversations[0].kind, ConversationKind::Codex);
        assert!(updated.updated_at >= s.created_at);
        let dup = SessionPatch {
            conversations: Some(vec![
                ConversationRef {
                    pane_id: "p".into(),
                    id: "1".into(),
                    kind: ConversationKind::Claude,
                },
                ConversationRef {
                    pane_id: "p".into(),
                    id: "2".into(),
                    kind: ConversationKind::Claude,
                },
            ]),
            ..Default::default()
        };
        assert!(store.update_session(&s.id, dup).is_err());
        assert!(
            store
                .update_session("nope", SessionPatch::default())
                .is_err()
        );
    }

    #[test]
    fn deleting_a_session_frees_its_branch_and_workspaces_need_to_be_empty() {
        let (_d, store) = store();
        let ws = store.create_workspace(new_ws("Work")).unwrap();
        let s = store
            .create_session(new_session(&ws, "C:\\api", "b"))
            .unwrap();
        assert_eq!(
            store.delete_workspace(&ws.id),
            Err(StoreError::WorkspaceNotEmpty { session_count: 1 })
        );
        store.delete_session(&s.id).unwrap();
        assert!(matches!(
            store.delete_session(&s.id),
            Err(StoreError::NotFound { .. })
        ));
        store
            .create_session(new_session(&ws, "C:\\api", "b"))
            .unwrap();
        let s2 = store.snapshot().unwrap().sessions.remove(0);
        store.delete_session(&s2.id).unwrap();
        store.delete_workspace(&ws.id).unwrap();
        assert!(store.snapshot().unwrap().workspaces.is_empty());
    }

    #[test]
    fn worktree_path_uses_the_slug_and_survives_renames() {
        let (dir, store) = store();
        let ws = store.create_workspace(new_ws("Work")).unwrap();
        let s = store
            .create_session(new_session(&ws, "C:\\code\\api", "feature/rate-limit"))
            .unwrap();
        let expected = dir
            .path()
            .join("wt")
            .join("work")
            .join("api-feature-rate-limit");
        assert_eq!(store.worktree_path(&s.id).unwrap(), expected);
        let rename = WorkspacePatch {
            name: Some("Renamed".into()),
            ..Default::default()
        };
        store.update_workspace(&ws.id, rename).unwrap();
        assert_eq!(store.worktree_path(&s.id).unwrap(), expected);
        assert!(store.worktree_path("nope").is_err());
    }

    #[test]
    fn previews_the_path_before_the_session_exists() {
        let (dir, store) = store();
        let ws = store.create_workspace(new_ws("Work")).unwrap();
        let path = store
            .preview_worktree_path(&ws.id, r"C:\code\api", "feature/x")
            .unwrap();
        assert_eq!(
            path,
            dir.path().join("wt").join("work").join("api-feature-x")
        );
        assert_eq!(store.root(), dir.path());
        assert!(store.preview_worktree_path("nope", r"C:\api", "x").is_err());
    }

    #[test]
    fn a_corrupt_file_surfaces_as_a_typed_error_then_recovers() {
        let (dir, store) = store();
        std::fs::write(dir.path().join(FILE_NAME), "garbage").unwrap();
        assert!(matches!(store.snapshot(), Err(StoreError::Corrupt { .. })));
        let backups = std::fs::read_dir(dir.path())
            .unwrap()
            .filter(|e| {
                e.as_ref()
                    .unwrap()
                    .file_name()
                    .to_string_lossy()
                    .ends_with(".bak")
            })
            .count();
        assert_eq!(backups, 1);
        assert!(store.snapshot().unwrap().workspaces.is_empty());
    }

    #[test]
    fn migrates_a_v1_file_on_load_and_writes_it_back_as_current() {
        let (dir, store) = store();
        let v1 = include_str!("fixtures/store_v1.json");
        std::fs::write(dir.path().join(FILE_NAME), v1).unwrap();
        let data = store.snapshot().unwrap();
        assert_eq!(data.sessions.len(), 1);
        store.create_workspace(new_ws("Extra")).unwrap();
        let on_disk = std::fs::read_to_string(dir.path().join(FILE_NAME)).unwrap();
        assert!(on_disk.contains(&format!("\"schemaVersion\": {SCHEMA_VERSION}")));
    }

    #[test]
    fn a_conversation_needs_an_existing_folder_and_defaults_its_name() {
        let (dir, store) = store();
        let folder = dir.path().join("notes");
        std::fs::create_dir(&folder).unwrap();
        let path = folder.to_string_lossy().to_string();

        let made = store
            .create_conversation(NewConversation {
                name: None,
                folder: path.clone(),
            })
            .unwrap();
        assert_eq!(made.name, "notes");
        assert_eq!(made.folder, path);
        assert!(!made.git_prompt_dismissed);

        let named = store
            .create_conversation(NewConversation {
                name: Some("  Ideas ".into()),
                folder: path.clone(),
            })
            .unwrap();
        assert_eq!(named.name, "Ideas");

        for bad in ["", "   ", "C:\\definitely\\not\\here"] {
            let err = store.create_conversation(NewConversation {
                name: None,
                folder: bad.into(),
            });
            assert!(matches!(err, Err(StoreError::Validation { .. })), "{bad:?}");
        }
    }

    #[test]
    fn a_conversation_keeps_its_terminals_and_survives_a_reopen() {
        let (dir, store) = store();
        let made = store
            .create_conversation(NewConversation {
                name: None,
                folder: dir.path().to_string_lossy().to_string(),
            })
            .unwrap();
        let panes = vec![PaneRef {
            id: format!("{}:extra:1", made.id),
            kind: PaneKind::Extra,
            place: Some(PanePlace::Worktree),
        }];
        let updated = store
            .update_conversation(
                &made.id,
                ConversationPatch {
                    panes: Some(panes.clone()),
                    layout: Some("{}".into()),
                    git_prompt_dismissed: Some(true),
                    ..ConversationPatch::default()
                },
            )
            .unwrap();
        assert_eq!(updated.panes, panes);
        assert!(updated.git_prompt_dismissed);

        // A patch that omits a field leaves it alone.
        let renamed = store
            .update_conversation(
                &made.id,
                ConversationPatch {
                    name: Some("Renamed".into()),
                    ..ConversationPatch::default()
                },
            )
            .unwrap();
        assert_eq!((renamed.layout.as_str(), renamed.panes.len()), ("{}", 1));

        let reopened = Store::new(dir.path().to_path_buf()).snapshot().unwrap();
        assert_eq!(reopened.conversations, vec![renamed]);
        assert!(
            store
                .update_conversation(
                    &made.id,
                    ConversationPatch {
                        name: Some(" ".into()),
                        ..ConversationPatch::default()
                    }
                )
                .is_err()
        );
    }

    #[test]
    fn deleting_a_conversation_leaves_its_folder_alone() {
        let (dir, store) = store();
        let made = store
            .create_conversation(NewConversation {
                name: None,
                folder: dir.path().to_string_lossy().to_string(),
            })
            .unwrap();
        store.delete_conversation(&made.id).unwrap();
        assert!(dir.path().is_dir());
        assert!(store.snapshot().unwrap().conversations.is_empty());
        assert!(matches!(
            store.delete_conversation(&made.id),
            Err(StoreError::NotFound { .. })
        ));
    }

    #[test]
    fn a_file_without_conversations_loads_with_an_empty_list() {
        let (dir, store) = store();
        std::fs::write(
            dir.path().join("store.json"),
            r#"{"schemaVersion":2,"workspaces":[],"sessions":[]}"#,
        )
        .unwrap();
        assert!(store.snapshot().unwrap().conversations.is_empty());
    }

    #[test]
    fn folder_names_come_from_the_last_component() {
        assert_eq!(folder_name("C:\\work\\notes\\"), "notes");
        assert_eq!(folder_name("/home/me/ideas"), "ideas");
        assert_eq!(folder_name("C:\\"), "C:");
    }

    #[test]
    fn the_folder_of_a_conversation_comes_from_its_id() {
        let (dir, store) = store();
        let made = store
            .create_conversation(NewConversation {
                name: None,
                folder: dir.path().to_string_lossy().to_string(),
            })
            .unwrap();
        assert_eq!(store.conversation_folder(&made.id).unwrap(), dir.path());
        assert!(matches!(
            store.conversation_folder("c-missing"),
            Err(StoreError::NotFound { .. })
        ));
    }
}
