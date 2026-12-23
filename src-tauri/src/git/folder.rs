//! Is a plain folder (a Conversation's, ADR 0017) a git repository yet? Read-only: it never
//! changes the folder, so it is safe to ask whenever the user looks at the conversation.

use super::run_git;
use serde::Serialize;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum FolderGit {
    /// Not inside a repository (or the folder is gone, or git is not installed).
    None,
    /// Inside a repository: the folder itself or any folder below its root.
    #[serde(rename_all = "camelCase")]
    Repo {
        /// The repository's top-level folder, which may be above the asked folder.
        root: String,
        /// Empty on a detached HEAD.
        branch: String,
        /// False in a repository with no commit yet (its first commit is still to come).
        has_commits: bool,
        /// Uncommitted or untracked files, anywhere in the repository.
        dirty: bool,
    },
}

/// The top-level folder of the repository `folder` is in, if any.
pub fn repo_root(folder: &Path) -> Option<PathBuf> {
    if !folder.is_dir() {
        return None;
    }
    run_git(folder, &["rev-parse", "--show-toplevel"])
        .ok()
        .filter(|root| !root.is_empty())
        .map(PathBuf::from)
}

pub fn folder_git_state(folder: &Path) -> FolderGit {
    let Some(root) = repo_root(folder) else {
        return FolderGit::None;
    };
    FolderGit::Repo {
        root: root.to_string_lossy().into_owned(),
        branch: run_git(folder, &["symbolic-ref", "--short", "-q", "HEAD"]).unwrap_or_default(),
        has_commits: run_git(folder, &["rev-parse", "--verify", "-q", "HEAD"]).is_ok(),
        dirty: run_git(folder, &["status", "--porcelain"]).is_ok_and(|out| !out.is_empty()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::testutil::{commit_file, git, repo};
    use std::fs;
    use tempfile::TempDir;

    /// Git prints the long form of a path while `TempDir` may hand out the 8.3 short one
    /// (`RUNNER~1` on the GitHub runner), so compare the canonical forms.
    fn same(a: &str, b: &Path) -> bool {
        let canon = |p: &Path| fs::canonicalize(p).unwrap_or_else(|_| p.to_path_buf());
        canon(Path::new(a)) == canon(b)
    }

    #[test]
    fn a_plain_folder_is_not_a_repository() {
        let dir = TempDir::new().unwrap();
        fs::write(dir.path().join("notes.txt"), "x").unwrap();
        assert_eq!(folder_git_state(dir.path()), FolderGit::None);
    }

    #[test]
    fn a_missing_folder_is_not_a_repository() {
        let dir = TempDir::new().unwrap();
        assert_eq!(folder_git_state(&dir.path().join("gone")), FolderGit::None);
    }

    #[test]
    fn a_clean_repository_reports_its_branch_and_commits() {
        let repo = repo();
        let FolderGit::Repo {
            root,
            branch,
            has_commits,
            dirty,
        } = folder_git_state(repo.path())
        else {
            panic!("expected a repository");
        };
        assert!(same(&root, repo.path()), "{root}");
        assert_eq!(branch, "main");
        assert!(has_commits);
        assert!(!dirty);
    }

    #[test]
    fn changes_make_it_dirty() {
        let repo = repo();
        fs::write(repo.path().join("new.txt"), "x").unwrap();
        assert!(matches!(
            folder_git_state(repo.path()),
            FolderGit::Repo { dirty: true, .. }
        ));
    }

    #[test]
    fn a_repository_with_no_commit_yet_is_reported_as_such() {
        let dir = TempDir::new().unwrap();
        git(dir.path(), &["init", "-b", "main"]);
        fs::write(dir.path().join("draft.md"), "x").unwrap();
        let FolderGit::Repo {
            branch,
            has_commits,
            dirty,
            ..
        } = folder_git_state(dir.path())
        else {
            panic!("expected a repository");
        };
        assert_eq!(branch, "main");
        assert!(!has_commits);
        assert!(dirty);
    }

    #[test]
    fn a_folder_inside_a_repository_reports_the_repository_root() {
        let repo = repo();
        let sub = repo.path().join("docs").join("drafts");
        fs::create_dir_all(&sub).unwrap();
        let FolderGit::Repo { root, .. } = folder_git_state(&sub) else {
            panic!("expected a repository");
        };
        assert!(same(&root, repo.path()), "{root}");
    }

    #[test]
    fn a_detached_head_has_no_branch() {
        let repo = repo();
        commit_file(repo.path(), "b.txt");
        git(repo.path(), &["checkout", "--detach", "HEAD~1"]);
        assert!(matches!(
            folder_git_state(repo.path()),
            FolderGit::Repo { ref branch, has_commits: true, .. } if branch.is_empty()
        ));
    }

    #[test]
    fn serializes_with_a_kind_tag_and_camel_case_fields() {
        assert_eq!(
            serde_json::to_value(FolderGit::None).unwrap(),
            serde_json::json!({ "kind": "none" })
        );
        assert_eq!(
            serde_json::to_value(FolderGit::Repo {
                root: "C:/r".into(),
                branch: "main".into(),
                has_commits: false,
                dirty: true,
            })
            .unwrap(),
            serde_json::json!({
                "kind": "repo", "root": "C:/r", "branch": "main", "hasCommits": false, "dirty": true
            })
        );
    }
}
