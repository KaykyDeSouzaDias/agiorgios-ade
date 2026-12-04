//! Persistence of workspaces and sessions: one versioned JSON file in the app data directory.
//! Worktrees are not stored; their path is derived (`paths::worktree_path`).

mod error;
mod file;
mod migrate;
mod model;
mod ops;
mod paths;
mod validate;

pub use error::StoreError;
pub use model::{
    NewSession, NewWorkspace, Session, SessionPatch, StoreData, Workspace, WorkspacePatch,
};
pub use ops::Store;
