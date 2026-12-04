//! Persisted entities. References only: conversation ids and notes, never transcripts.

use serde::{Deserialize, Serialize};

/// Bump together with a migration step in `migrate.rs`.
pub const SCHEMA_VERSION: u32 = 2;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum WorkspaceRule {
    /// Agents never push.
    Careful,
    /// Agents may push and open PRs.
    Free,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Preset {
    pub name: String,
    pub path: String,
    /// Typed by the user, never read from the repo (see `prepare/`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub preparation_command: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    pub id: String,
    pub name: String,
    /// Immutable folder-safe name used in the worktree path, so renaming never moves a worktree.
    pub slug: String,
    pub rule: WorkspaceRule,
    #[serde(default)]
    pub presets: Vec<Preset>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SessionStatus {
    Active,
    Saved,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ConversationKind {
    Claude,
    Codex,
}

/// Which agent conversation a pane holds, so Resume can reopen it (`claude --resume <id>`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversationRef {
    pub pane_id: String,
    pub id: String,
    pub kind: ConversationKind,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    pub id: String,
    pub workspace_id: String,
    pub name: String,
    pub repo: String,
    pub branch: String,
    pub base_branch: String,
    pub status: SessionStatus,
    #[serde(default)]
    pub conversations: Vec<ConversationRef>,
    #[serde(default)]
    pub notes: String,
    /// Unix milliseconds.
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoreData {
    pub schema_version: u32,
    pub workspaces: Vec<Workspace>,
    pub sessions: Vec<Session>,
}

impl Default for StoreData {
    fn default() -> Self {
        Self {
            schema_version: SCHEMA_VERSION,
            workspaces: Vec::new(),
            sessions: Vec::new(),
        }
    }
}

/// Input for creating a workspace.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewWorkspace {
    pub name: String,
    pub rule: WorkspaceRule,
    #[serde(default)]
    pub presets: Vec<Preset>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspacePatch {
    pub name: Option<String>,
    pub rule: Option<WorkspaceRule>,
    pub presets: Option<Vec<Preset>>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewSession {
    pub workspace_id: String,
    pub name: String,
    pub repo: String,
    pub branch: String,
    pub base_branch: String,
}

/// Repo and branch are immutable: the worktree path must never change.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionPatch {
    pub name: Option<String>,
    pub status: Option<SessionStatus>,
    pub conversations: Option<Vec<ConversationRef>>,
    pub notes: Option<String>,
}
