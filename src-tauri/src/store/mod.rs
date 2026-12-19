//! Persistence of workspaces and sessions: one versioned JSON file in the app data directory.
//! Worktrees are not stored; their path is derived (`paths::worktree_path`).

mod convert;
mod error;
mod file;
mod migrate;
mod model;
mod ops;
// `pub(crate)`: the git funnel calls the single `worktree_path` function (ADR 0010).
pub(crate) mod paths;
mod validate;

pub use error::StoreError;
pub use model::{
    Conversation, ConversationPatch, ConvertTarget, NewConversation, NewSession, NewWorkspace,
    Session, SessionPatch, StoreData, Workspace, WorkspacePatch,
};
pub use ops::Store;
