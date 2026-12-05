//! Read-only questions about the worktrees a repo already has.

use super::{GitError, run_git};
use std::path::Path;

/// One entry of `git worktree list --porcelain`.
pub struct WorktreeEntry {
    pub path: String,
    /// `None` for a detached HEAD.
    pub branch: Option<String>,
}

pub fn list(repo: &Path) -> Result<Vec<WorktreeEntry>, GitError> {
    let out = run_git(repo, &["worktree", "list", "--porcelain"])?;
    let mut entries: Vec<WorktreeEntry> = Vec::new();
    for line in out.lines() {
        if let Some(path) = line.strip_prefix("worktree ") {
            entries.push(WorktreeEntry {
                path: path.to_string(),
                branch: None,
            });
        } else if let Some(branch) = line.strip_prefix("branch refs/heads/")
            && let Some(last) = entries.last_mut()
        {
            last.branch = Some(branch.to_string());
        }
    }
    Ok(entries)
}

/// Spelling-independent form of a path for comparison: forward slashes, no trailing slash, no
/// `\?\` prefix, lower case on Windows (where paths are case-insensitive).
fn normalize(path: &str) -> String {
    let unified = path.replace('\\', "/");
    let trimmed = unified.trim_start_matches("//?/").trim_end_matches('/');
    if cfg!(windows) {
        trimmed.to_lowercase()
    } else {
        trimmed.to_string()
    }
}

/// Same folder, whatever the spelling (separators, case on Windows, short names). When a path
/// cannot be resolved on disk (it was deleted) the normalized spellings are compared.
pub fn same_path(a: &str, b: &Path) -> bool {
    let b_text = b.to_string_lossy();
    if normalize(a) == normalize(&b_text) {
        return true;
    }
    matches!((Path::new(a).canonicalize(), b.canonicalize()), (Ok(a), Ok(b)) if a == b)
}

/// The folder where `branch` is checked out (the main repo counts), if any.
pub fn checked_out_at(repo: &Path, branch: &str) -> Result<Option<String>, GitError> {
    Ok(list(repo)?
        .into_iter()
        .find(|entry| entry.branch.as_deref() == Some(branch))
        .map(|entry| entry.path))
}

/// Whether git still lists `path` as a worktree of `repo`.
pub fn is_registered(repo: &Path, path: &Path) -> Result<bool, GitError> {
    Ok(list(repo)?.iter().any(|entry| same_path(&entry.path, path)))
}

/// Whether a local branch exists.
pub fn local_branch_exists(repo: &Path, branch: &str) -> bool {
    run_git(
        repo,
        &[
            "rev-parse",
            "--verify",
            "--quiet",
            &format!("refs/heads/{branch}"),
        ],
    )
    .is_ok()
}

/// Rejects names git would not accept as a branch (also anything starting with `-`, which would
/// be read as an option).
pub fn check_branch_name(repo: &Path, name: &str) -> bool {
    !name.starts_with('-') && run_git(repo, &["check-ref-format", "--branch", name]).is_ok()
}

/// Names of the configured remotes.
pub fn remotes(repo: &Path) -> Result<Vec<String>, GitError> {
    Ok(run_git(repo, &["remote"])?
        .lines()
        .map(str::to_owned)
        .collect())
}

/// Local branches and the one the repo folder has checked out (empty on a detached HEAD).
#[derive(Debug, serde::Serialize, PartialEq)]
pub struct BranchList {
    pub current: String,
    pub branches: Vec<String>,
}

/// What the New session form offers as base and existing branches. Branches already open in a
/// worktree are still listed; the funnel refuses them with a precise error.
pub fn branch_list(repo: &Path) -> Result<BranchList, GitError> {
    let names = run_git(
        repo,
        &["for-each-ref", "--format=%(refname:short)", "refs/heads"],
    )?;
    Ok(BranchList {
        current: run_git(repo, &["branch", "--show-current"])?,
        branches: names.lines().map(str::to_owned).collect(),
    })
}

#[cfg(test)]
mod branch_list_tests {
    use super::*;
    use crate::git::testutil::{git, repo};

    #[test]
    fn lists_local_branches_and_the_current_one() {
        let dir = repo();
        git(dir.path(), &["branch", "feat/x"]);
        let list = branch_list(dir.path()).unwrap();
        assert_eq!(list.current, "main");
        assert_eq!(list.branches, vec!["feat/x", "main"]);
    }

    #[test]
    fn fails_outside_a_repo() {
        let dir = tempfile::TempDir::new().unwrap();
        assert!(branch_list(dir.path()).is_err());
    }
}
