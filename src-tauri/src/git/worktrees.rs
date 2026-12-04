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
