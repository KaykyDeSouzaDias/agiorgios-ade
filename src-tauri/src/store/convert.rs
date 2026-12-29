//! A conversation becomes a session (ADR 0017): one write that adds the session, carrying the
//! terminals, their layout and the Claude ids, and removes the conversation record.

use super::error::StoreError;
use super::model::{ConvertTarget, Session, SessionStatus};
use super::ops::{Store, ensure_branch_free, find_workspace, new_id, now_ms};
use super::validate;

/// A folder below the repository root, `/`-separated: never absolute and never leaving the worktree.
fn subdir(value: &str) -> Result<String, StoreError> {
    let trimmed = value.trim().trim_matches('/');
    let escapes = trimmed.split('/').any(|part| part == "..") || trimmed.contains(['\\', ':']);
    if escapes {
        return Err(StoreError::invalid(
            "subdir",
            "not a folder inside the repository",
        ));
    }
    Ok(trimmed.to_string())
}

impl Store {
    pub fn convert_conversation(
        &self,
        id: &str,
        target: ConvertTarget,
    ) -> Result<Session, StoreError> {
        let name = validate::required("name", &target.name)?;
        let repo = validate::required("repo", &target.repo)?;
        let branch = validate::branch("branch", &target.branch)?;
        let base_branch = validate::branch("baseBranch", &target.base_branch)?;
        let subdir = subdir(&target.subdir)?;
        self.mutate(|data| {
            find_workspace(data, &target.workspace_id)?;
            let index = data
                .conversations
                .iter()
                .position(|c| c.id == id)
                .ok_or_else(|| StoreError::not_found("conversation", id))?;
            ensure_branch_free(data, &repo, &branch)?;
            let conversation = data.conversations.remove(index);
            let now = now_ms();
            let session = Session {
                id: new_id("s"),
                workspace_id: target.workspace_id,
                name,
                repo,
                branch,
                base_branch,
                subdir,
                status: SessionStatus::Active,
                conversations: conversation.conversations,
                panes: conversation.panes,
                layout: conversation.layout,
                notes: conversation.notes,
                created_at: now,
                updated_at: now,
                saved_at: None,
            };
            data.sessions.push(session.clone());
            Ok(session)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::model::{
        Conversation, ConversationKind, ConversationPatch, ConversationRef, NewConversation,
        NewWorkspace, PaneKind, PaneRef, Workspace, WorkspaceRule,
    };
    use tempfile::{TempDir, tempdir};

    fn target(workspace_id: &str) -> ConvertTarget {
        ConvertTarget {
            workspace_id: workspace_id.into(),
            name: "From a chat".into(),
            repo: "C:/code/app".into(),
            branch: "feat/chat".into(),
            base_branch: "main".into(),
            subdir: "docs".into(),
        }
    }

    /// A store with one workspace and one conversation whose folder exists.
    fn setup() -> (TempDir, Store, TempDir, Workspace, Conversation) {
        let dir = tempdir().unwrap();
        let store = Store::new(dir.path().to_path_buf());
        let folder = tempdir().unwrap();
        let ws = store
            .create_workspace(NewWorkspace {
                name: "Work".into(),
                rule: WorkspaceRule::Careful,
                presets: vec![],
            })
            .unwrap();
        let conversation = store
            .create_conversation(NewConversation {
                name: None,
                folder: folder.path().to_string_lossy().into_owned(),
            })
            .unwrap();
        (dir, store, folder, ws, conversation)
    }

    #[test]
    fn the_session_carries_the_terminals_and_the_conversation_is_gone() {
        let (_dir, store, folder, ws, conversation) = setup();
        let refs = vec![ConversationRef {
            pane_id: "claude".into(),
            id: "11111111-1111-1111-1111-111111111111".into(),
            kind: ConversationKind::Claude,
        }];
        store
            .update_conversation(
                &conversation.id,
                ConversationPatch {
                    conversations: Some(refs.clone()),
                    panes: Some(vec![PaneRef {
                        id: "claude".into(),
                        kind: PaneKind::Claude,
                        place: None,
                    }]),
                    layout: Some("{\"grid\":1}".into()),
                    notes: Some("remember".into()),
                    ..Default::default()
                },
            )
            .unwrap();

        let session = store
            .convert_conversation(&conversation.id, target(&ws.id))
            .unwrap();

        assert_eq!(session.conversations, refs);
        assert_eq!(session.panes.len(), 1);
        assert_eq!(session.layout, "{\"grid\":1}");
        assert_eq!(session.notes, "remember");
        assert_eq!(session.subdir, "docs");
        assert_eq!(session.status, SessionStatus::Active);
        let data = store.snapshot().unwrap();
        assert!(data.conversations.is_empty());
        assert_eq!(data.sessions, vec![session]);
        // The folder is never touched by the record swap.
        assert!(folder.path().exists());
    }

    #[test]
    fn a_refused_conversion_keeps_the_conversation() {
        let (_dir, store, folder, ws, conversation) = setup();

        let mut escaping = target(&ws.id);
        escaping.subdir = "../outside".into();
        assert!(
            store
                .convert_conversation(&conversation.id, escaping)
                .is_err()
        );
        assert!(
            store
                .convert_conversation(&conversation.id, target("w-gone"))
                .is_err()
        );
        assert!(
            store
                .convert_conversation("c-gone", target(&ws.id))
                .is_err()
        );
        assert_eq!(store.snapshot().unwrap().conversations.len(), 1);

        store
            .convert_conversation(&conversation.id, target(&ws.id))
            .unwrap();
        let second = store
            .create_conversation(NewConversation {
                name: None,
                folder: folder.path().to_string_lossy().into_owned(),
            })
            .unwrap();
        // The branch is taken now: a second conversion onto it is refused and keeps the record.
        let refused = store.convert_conversation(&second.id, target(&ws.id));
        assert!(matches!(refused, Err(StoreError::BranchTaken { .. })));
        assert_eq!(store.snapshot().unwrap().conversations.len(), 1);
    }
}
