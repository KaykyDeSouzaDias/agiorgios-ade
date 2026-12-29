//! Numbers about a workspace's sessions, read from git and from Claude Code's transcripts
//! (ADR 0020). Read-only: nothing is fetched, changed or stored.

pub mod activity;
mod tokens;

use crate::claude::config_dir;
use crate::git::history::own_commits_since;
use crate::store::{Store, StoreError};
use serde::Serialize;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use tokens::{ModelTokens, Search};

/// What is read about one session.
pub struct Source {
    id: String,
    repo: PathBuf,
    branch: String,
    base: String,
    /// Where its terminals run.
    cwd: String,
    conversations: Vec<String>,
    created_ms: i64,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SessionUsage {
    pub session_id: String,
    pub models: Vec<ModelTokens>,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceInsights {
    pub commits: usize,
    /// Only the sessions that spent tokens in the period.
    pub usage: Vec<SessionUsage>,
}

/// The sessions of a workspace, as the store knows them.
pub fn sources(store: &Store, workspace_id: &str) -> Result<Vec<Source>, StoreError> {
    store
        .snapshot()?
        .sessions
        .into_iter()
        .filter(|s| s.workspace_id == workspace_id)
        .map(|s| {
            let mut cwd = store.worktree_path(&s.id)?;
            cwd.extend(s.subdir.split('/').filter(|part| !part.is_empty()));
            Ok(Source {
                repo: PathBuf::from(s.repo),
                branch: s.branch,
                base: s.base_branch,
                cwd: cwd.display().to_string(),
                conversations: s.conversations.into_iter().map(|c| c.id).collect(),
                created_ms: s.created_at,
                id: s.id,
            })
        })
        .collect()
}

fn gather(sources: &[Source], projects: Option<&Path>, since_ms: i64) -> WorkspaceInsights {
    let mut commits = HashSet::new();
    let mut seen = HashSet::new();
    let mut usage = Vec::new();
    for source in sources {
        // A repository that moved or a deleted branch must not take the whole page down.
        let own = own_commits_since(&source.repo, &source.branch, &source.base, since_ms / 1000);
        commits.extend(own.unwrap_or_default());
        let Some(projects) = projects else { continue };
        let search = Search {
            cwd: &source.cwd,
            ids: &source.conversations,
            since_ms,
            created_ms: source.created_ms,
        };
        let models = tokens::usage(projects, &search, &mut seen);
        if !models.is_empty() {
            usage.push(SessionUsage {
                session_id: source.id.clone(),
                models,
            });
        }
    }
    WorkspaceInsights {
        commits: commits.len(),
        usage,
    }
}

pub fn collect(sources: &[Source], since_ms: i64) -> WorkspaceInsights {
    let projects = config_dir().map(|dir| dir.join("projects"));
    gather(sources, projects.as_deref(), since_ms)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::{NewSession, NewWorkspace};
    use tempfile::tempdir;

    #[test]
    fn a_workspace_lists_only_its_own_sessions_and_survives_a_missing_repo() {
        let dir = tempdir().unwrap();
        let store = Store::new(dir.path().to_path_buf());
        let input = |name: &str| -> NewWorkspace {
            serde_json::from_value(serde_json::json!({ "name": name, "rule": "free" })).unwrap()
        };
        let work = store.create_workspace(input("Work")).unwrap();
        let other = store.create_workspace(input("Other")).unwrap();
        for workspace_id in [&work.id, &other.id] {
            let session: NewSession = serde_json::from_value(serde_json::json!({
                "workspaceId": workspace_id,
                "name": "x",
                "repo": dir.path().join("gone"),
                "branch": format!("feature/{workspace_id}"),
                "baseBranch": "main",
            }))
            .unwrap();
            store.create_session(session).unwrap();
        }

        let found = sources(&store, &work.id).unwrap();

        assert_eq!(found.len(), 1);
        assert_eq!(
            gather(&found, Some(dir.path()), 0),
            WorkspaceInsights {
                commits: 0,
                usage: Vec::new()
            }
        );
    }
}
