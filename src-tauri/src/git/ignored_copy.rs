//! Copies git-ignored files (`.env`, ...) from the main repo into a new worktree, which only gets
//! tracked files from git (ADR 0019).

use super::folder::repo_root;
use super::{GitError, ignored_paths, run_git};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

/// The repository's top-level folder: a worktree is always the whole repository.
fn top(repo: &Path) -> PathBuf {
    repo_root(repo).unwrap_or_else(|| repo.to_path_buf())
}

/// What can be copied from `repo`: ignored files, and ignored folders ending in `/`.
pub fn copyable(repo: &Path) -> Result<Vec<String>, GitError> {
    ignored_paths(&top(repo))
}

fn is_link(path: &Path) -> bool {
    fs::symlink_metadata(path).is_ok_and(|m| m.file_type().is_symlink())
}

/// Copies one file or folder. What exists at the destination (the branch's own version) is kept.
/// Links and junctions are not followed: they may point back into the main repo, so they are
/// reported instead.
fn copy_entry(from: &Path, to: &Path, relative: &str, not_copied: &mut Vec<String>) {
    if is_link(from) || is_link(to) {
        not_copied.push(relative.to_string());
    } else if from.is_dir() {
        copy_dir(from, to, relative, not_copied);
    } else if !to.exists() && fs::copy(from, to).is_err() {
        not_copied.push(relative.to_string());
    }
}

fn copy_dir(from: &Path, to: &Path, relative: &str, not_copied: &mut Vec<String>) {
    let entries = fs::create_dir_all(to).and_then(|()| fs::read_dir(from));
    let Ok(entries) = entries else {
        not_copied.push(relative.to_string());
        return;
    };
    let relative = relative.trim_end_matches('/');
    for entry in entries {
        let Ok(entry) = entry else {
            not_copied.push(relative.to_string());
            continue;
        };
        let name = entry.file_name();
        let child = format!("{relative}/{}", name.to_string_lossy());
        copy_entry(&entry.path(), &to.join(&name), &child, not_copied);
    }
}

/// True when a parent of `relative` inside the worktree is a link, which would lead outside it.
fn leaves_worktree(worktree: &Path, relative: &str) -> bool {
    Path::new(relative)
        .ancestors()
        .skip(1)
        .any(|parent| is_link(&worktree.join(parent)))
}

fn copy_path(repo: &Path, worktree: &Path, relative: &str, not_copied: &mut Vec<String>) {
    let to = worktree.join(relative);
    let parent_ready = !leaves_worktree(worktree, relative)
        && to.parent().is_some_and(|p| fs::create_dir_all(p).is_ok());
    if parent_ready {
        copy_entry(&repo.join(relative), &to, relative, not_copied);
    } else {
        not_copied.push(relative.to_string());
    }
}

/// The checked-out branch may ignore less than the main repo does. A copy it does not ignore would
/// end up in the WIP commit (a secret in the history), so it is taken back and reported.
fn drop_unignored(worktree: &Path, copied: &[String], not_copied: &mut Vec<String>) {
    let mut args = vec!["ls-files", "--others", "--exclude-standard", "-z", "--"];
    args.extend(copied.iter().map(String::as_str));
    let Ok(out) = run_git(worktree, &args) else {
        return;
    };
    for path in out.split('\0').filter(|p| !p.is_empty()) {
        let _ = fs::remove_file(worktree.join(path));
        not_copied.push(path.to_string());
    }
}

/// Copies the `selected` ignored paths of `repo` into `worktree` and returns the ones that were not
/// copied. Only paths git lists as ignored are accepted, so nothing outside the repo can be named.
pub fn copy_ignored(repo: &Path, worktree: &Path, selected: &[String]) -> Vec<String> {
    if selected.is_empty() {
        return Vec::new();
    }
    let repo = top(repo);
    let Ok(ignored) = ignored_paths(&repo) else {
        return selected.to_vec();
    };
    let ignored: HashSet<&str> = ignored.iter().map(String::as_str).collect();
    let (copied, mut not_copied): (Vec<String>, Vec<String>) = selected
        .iter()
        .cloned()
        .partition(|path| ignored.contains(path.as_str()));
    for path in &copied {
        copy_path(&repo, worktree, path, &mut not_copied);
    }
    if !copied.is_empty() {
        drop_unignored(worktree, &copied, &mut not_copied);
    }
    not_copied
}

#[cfg(test)]
mod tests {
    use super::super::testutil::*;
    use super::super::worktree_add_new;
    use super::*;
    use tempfile::TempDir;

    fn write(root: &Path, path: &str, text: &str) {
        let path = root.join(path);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, text).unwrap();
    }

    /// A repo ignoring `.env` and `node_modules/`, plus an empty worktree of it.
    fn setup() -> (TempDir, TempDir, PathBuf) {
        let repo = repo();
        write(repo.path(), ".env", "SECRET=1");
        write(repo.path(), "api/.env", "API=1");
        write(repo.path(), "node_modules/dep/index.js", "x");
        let holder = TempDir::new().unwrap();
        let wt = holder.path().join("wt");
        worktree_add_new(repo.path(), "main", "feature/x", &wt).unwrap();
        (repo, holder, wt)
    }

    fn owned(paths: &[&str]) -> Vec<String> {
        paths.iter().map(|p| p.to_string()).collect()
    }

    #[test]
    fn copies_only_the_selected_files_and_folders() {
        let (repo, _holder, wt) = setup();
        let listed = copyable(repo.path()).unwrap();
        assert!(listed.contains(&".env".to_string()), "{listed:?}");

        let failed = copy_ignored(repo.path(), &wt, &owned(&[".env", "api/"]));

        assert!(failed.is_empty(), "{failed:?}");
        assert_eq!(fs::read_to_string(wt.join(".env")).unwrap(), "SECRET=1");
        assert_eq!(fs::read_to_string(wt.join("api/.env")).unwrap(), "API=1");
        assert!(!wt.join("node_modules").exists());
    }

    #[test]
    fn refuses_a_path_git_does_not_list_as_ignored() {
        let (repo, _holder, wt) = setup();
        fs::write(repo.path().join("untracked.txt"), "x").unwrap();
        let wanted = owned(&["untracked.txt", "../wt", "a.txt"]);

        assert_eq!(copy_ignored(repo.path(), &wt, &wanted), wanted);
        assert!(!wt.join("untracked.txt").exists());
    }

    #[test]
    fn keeps_the_version_the_branch_already_has() {
        let (repo, _holder, wt) = setup();
        fs::write(wt.join(".env"), "BRANCH=1").unwrap();

        copy_ignored(repo.path(), &wt, &owned(&[".env"]));

        assert_eq!(fs::read_to_string(wt.join(".env")).unwrap(), "BRANCH=1");
    }

    #[test]
    fn takes_back_a_file_the_branch_does_not_ignore() {
        let (repo, _holder, wt) = setup();
        fs::write(wt.join(".gitignore"), "node_modules/\n").unwrap();

        let failed = copy_ignored(repo.path(), &wt, &owned(&[".env"]));

        assert_eq!(failed, owned(&[".env"]));
        assert!(!wt.join(".env").exists());
    }
}
