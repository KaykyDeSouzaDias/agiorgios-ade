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

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PaneKind {
    Claude,
    Shell,
    Extra,
}

/// Where an extra terminal opened: the session's worktree or the repo folder.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PanePlace {
    Worktree,
    Repo,
}

/// A terminal the session had when it was saved, so Resume opens the same ones.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PaneRef {
    pub id: String,
    pub kind: PaneKind,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub place: Option<PanePlace>,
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
    /// Where the terminals open inside the worktree, `/`-separated; empty at its root. Only a session
    /// moved from a conversation in a subfolder of a repository has one (ADR 0017).
    #[serde(default)]
    pub subdir: String,
    pub status: SessionStatus,
    #[serde(default)]
    pub conversations: Vec<ConversationRef>,
    /// The terminals open when the session was saved (empty: the default two).
    #[serde(default)]
    pub panes: Vec<PaneRef>,
    /// The dock arrangement of those terminals, as the UI serialised it (opaque JSON text).
    #[serde(default)]
    pub layout: String,
    #[serde(default)]
    pub notes: String,
    /// Unix milliseconds.
    pub created_at: i64,
    pub updated_at: i64,
    /// When the session was last saved (Unix ms), `None` while it is active. Additive: a session
    /// saved before this field has none, and `updated_at` stands in for it (ADR 0019).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub saved_at: Option<i64>,
}

/// Work in a plain folder, outside any workspace and without git (ADR 0017). Unlike a session it
/// has no branch and no worktree: the folder is the real thing and the app never removes it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Conversation {
    pub id: String,
    pub name: String,
    pub folder: String,
    #[serde(default)]
    pub conversations: Vec<ConversationRef>,
    /// The terminals open at the last change (empty: the default two).
    #[serde(default)]
    pub panes: Vec<PaneRef>,
    /// The dock arrangement of those terminals, as the UI serialised it (opaque JSON text).
    #[serde(default)]
    pub layout: String,
    #[serde(default)]
    pub notes: String,
    /// The user answered "Not now" to the offer to move this folder into a session.
    #[serde(default)]
    pub git_prompt_dismissed: bool,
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
    /// Additive (ADR 0017): files written before it load with none, so the schema version stays.
    #[serde(default)]
    pub conversations: Vec<Conversation>,
}

impl Default for StoreData {
    fn default() -> Self {
        Self {
            schema_version: SCHEMA_VERSION,
            workspaces: Vec::new(),
            sessions: Vec::new(),
            conversations: Vec::new(),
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
    pub panes: Option<Vec<PaneRef>>,
    pub layout: Option<String>,
    pub notes: Option<String>,
}

/// What a conversation becomes when its folder is moved into a session (ADR 0017). The terminals,
/// layout, Claude ids and notes come from the conversation record itself.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConvertTarget {
    pub workspace_id: String,
    pub name: String,
    pub repo: String,
    pub branch: String,
    pub base_branch: String,
    #[serde(default)]
    pub subdir: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewConversation {
    /// Defaults to the folder's name.
    #[serde(default)]
    pub name: Option<String>,
    pub folder: String,
}

/// The folder is immutable, like a session's repo and branch.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversationPatch {
    pub name: Option<String>,
    pub conversations: Option<Vec<ConversationRef>>,
    pub panes: Option<Vec<PaneRef>>,
    pub layout: Option<String>,
    pub notes: Option<String>,
    pub git_prompt_dismissed: Option<bool>,
}
