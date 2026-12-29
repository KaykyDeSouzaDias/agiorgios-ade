//! Git driven through the `git` CLI, so behavior matches what the user sees in their own terminal.
//! Every call passes an argument array; nothing is ever interpolated into a shell string.

pub mod convert;
pub mod diff;
pub mod folder;
pub mod funnel;
pub mod history;
pub mod ignored_copy;
pub mod save;
#[cfg(test)]
mod testutil;
pub mod worktrees;

use std::path::Path;
use std::process::Command;
use std::time::Duration;

#[derive(Debug)]
pub struct GitError(pub String);

impl std::fmt::Display for GitError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for GitError {}

fn git_command(dir: &Path, args: &[&str]) -> Command {
    let mut command = Command::new("git");
    // The worktree lives under the app data folder, which is already long; without this Windows
    // git fails a checkout with "Filename too long" on deep trees (MAX_PATH, 260 characters).
    // It is ignored on other platforms.
    command
        .args(["-c", "core.longpaths=true"])
        .args(args)
        .current_dir(dir);
    crate::proc::no_window(&mut command);
    command
}

/// Runs `git <args>` inside `dir` and returns trimmed stdout.
pub fn run_git(dir: &Path, args: &[&str]) -> Result<String, GitError> {
    let output = git_command(dir, args)
        .output()
        .map_err(|e| GitError(format!("could not run git: {e}")))?;
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    } else {
        Err(GitError(
            String::from_utf8_lossy(&output.stderr).trim().to_string(),
        ))
    }
}

/// Like [`run_git`] for commands that talk to a remote (`pull`, `fetch`): it must never wait for
/// a password or an unknown-host prompt nobody can answer, and gives up after `timeout`.
pub fn run_git_network(dir: &Path, args: &[&str], timeout: Duration) -> Result<String, GitError> {
    let mut command = git_command(dir, args);
    command
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GCM_INTERACTIVE", "never");
    let user_ssh = std::env::var_os("GIT_SSH_COMMAND").is_some()
        || run_git(dir, &["config", "--get", "core.sshCommand"]).is_ok();
    if !user_ssh {
        command.env("GIT_SSH_COMMAND", "ssh -o BatchMode=yes");
    }
    match crate::proc::run(command, timeout, 64 * 1024) {
        Ok(out) if out.success => Ok(out.stdout.trim().to_string()),
        Ok(out) => Err(GitError(out.stderr.trim().to_string())),
        Err(crate::proc::RunError::TimedOut) => Err(GitError(format!(
            "git {} timed out after {}s",
            args.first().copied().unwrap_or(""),
            timeout.as_secs()
        ))),
        Err(crate::proc::RunError::Spawn(e)) => Err(GitError(format!("could not run git: {e}"))),
    }
}

/// Creates `branch` from `base` in a new worktree at `path`.
/// Callers update the base first (`git pull --ff-only`).
pub fn worktree_add_new(
    repo: &Path,
    base: &str,
    branch: &str,
    path: &Path,
) -> Result<(), GitError> {
    let path = path.to_string_lossy();
    run_git(repo, &["worktree", "add", "-b", branch, &path, base]).map(|_| ())
}

/// Opens an existing `branch` in a new worktree at `path`. Git refuses a branch that is already
/// checked out in another worktree.
pub fn worktree_add_existing(repo: &Path, branch: &str, path: &Path) -> Result<(), GitError> {
    let path = path.to_string_lossy();
    run_git(repo, &["worktree", "add", &path, branch]).map(|_| ())
}

/// Removes the worktree folder. Git refuses a folder with uncommitted changes; the app makes the
/// WIP commit first. The branch is never deleted.
pub fn worktree_remove(repo: &Path, path: &Path) -> Result<(), GitError> {
    let path = path.to_string_lossy();
    run_git(repo, &["worktree", "remove", &path]).map(|_| ())
}

/// Files and folders ignored by git that exist in the worktree (`.env`, `node_modules/`...).
/// `git worktree remove` deletes them without any warning, so Save must look at this list first.
pub fn ignored_paths(worktree: &Path) -> Result<Vec<String>, GitError> {
    let out = run_git(
        worktree,
        &[
            "-c",
            "core.quotePath=false",
            "ls-files",
            "--others",
            "--ignored",
            "--exclude-standard",
            "--directory",
        ],
    )?;
    Ok(out.lines().map(str::to_owned).collect())
}

/// Why a guarded remove did not happen.
#[derive(Debug)]
pub enum RemoveError {
    /// Ignored files would be deleted and the caller has not accepted that loss.
    IgnoredFiles(Vec<String>),
    Git(GitError),
}

/// Removes a worktree, but refuses while ignored files exist unless `accept_ignored_loss` is set,
/// so a `.env` is never lost silently. Uncommitted work is still refused by git itself.
pub fn worktree_remove_guarded(
    repo: &Path,
    path: &Path,
    accept_ignored_loss: bool,
) -> Result<(), RemoveError> {
    if !accept_ignored_loss {
        let ignored = ignored_paths(path).map_err(RemoveError::Git)?;
        if !ignored.is_empty() {
            return Err(RemoveError::IgnoredFiles(ignored));
        }
    }
    worktree_remove(repo, path).map_err(RemoveError::Git)
}

/// `git status --porcelain` of a worktree: empty means clean.
pub fn status_porcelain(worktree: &Path) -> Result<String, GitError> {
    run_git(worktree, &["status", "--porcelain"])
}

#[cfg(test)]
mod tests {
    use super::testutil::git;
    use super::*;
    use std::fs;
    use tempfile::TempDir;

    /// A real repo on `main` with one commit.
    fn repo() -> TempDir {
        let dir = TempDir::new().unwrap();
        git(dir.path(), &["init", "-b", "main"]);
        git(dir.path(), &["config", "user.email", "test@example.com"]);
        git(dir.path(), &["config", "user.name", "Test"]);
        git(dir.path(), &["config", "commit.gpgsign", "false"]);
        fs::write(dir.path().join("a.txt"), "a").unwrap();
        git(dir.path(), &["add", "-A"]);
        git(dir.path(), &["commit", "-m", "init"]);
        dir
    }

    /// A repo with `feature/x` open in its own folder. The second `TempDir` keeps that folder alive.
    fn repo_with_worktree() -> (TempDir, TempDir, std::path::PathBuf) {
        let repo = repo();
        let wt = TempDir::new().unwrap();
        let path = wt.path().join("one");
        worktree_add_new(repo.path(), "main", "feature/x", &path).unwrap();
        (repo, wt, path)
    }

    #[test]
    fn creates_a_branch_in_its_own_folder_and_leaves_the_repo_on_main() {
        let repo = repo();
        let wt = TempDir::new().unwrap();
        let path = wt.path().join("feature-x");

        worktree_add_new(repo.path(), "main", "feature/x", &path).unwrap();

        assert_eq!(
            run_git(&path, &["branch", "--show-current"]).unwrap(),
            "feature/x"
        );
        assert_eq!(
            run_git(repo.path(), &["branch", "--show-current"]).unwrap(),
            "main"
        );
    }

    #[test]
    fn opens_and_removes_a_worktree_whose_files_pass_260_characters() {
        let repo = repo();
        let deep: std::path::PathBuf = (0..8).map(|i| format!("{i}-{}", "d".repeat(30))).collect();
        let file = deep.join("a-long-component-test-file.test.tsx");
        fs::create_dir_all(repo.path().join(&deep)).unwrap();
        fs::write(repo.path().join(&file), "x").unwrap();
        git(repo.path(), &["add", "-A"]);
        git(repo.path(), &["commit", "-m", "deep"]);

        let wt = TempDir::new().unwrap();
        let path = wt.path().join("deep-tree-worktree-with-a-long-name");
        assert!(path.join(&file).to_string_lossy().len() > 260);

        worktree_add_new(repo.path(), "main", "feature/deep", &path).unwrap();
        assert!(path.join(&file).exists());

        worktree_remove(repo.path(), &path).unwrap();
        assert!(!path.exists());
    }

    #[test]
    fn two_branches_from_the_same_base_can_be_open_at_once() {
        let repo = repo();
        let wt = TempDir::new().unwrap();
        worktree_add_new(repo.path(), "main", "feature/one", &wt.path().join("one")).unwrap();
        worktree_add_new(repo.path(), "main", "feature/two", &wt.path().join("two")).unwrap();
    }

    #[test]
    fn refuses_the_same_branch_in_two_worktrees() {
        let repo = repo();
        let wt = TempDir::new().unwrap();
        worktree_add_new(repo.path(), "main", "feature/x", &wt.path().join("one")).unwrap();

        let second = worktree_add_existing(repo.path(), "feature/x", &wt.path().join("two"));
        assert!(second.is_err());
    }

    #[test]
    fn refuses_to_remove_a_dirty_worktree() {
        let (repo, _wt, path) = repo_with_worktree();
        fs::write(path.join("new.txt"), "wip").unwrap();

        assert!(!status_porcelain(&path).unwrap().is_empty());
        assert!(worktree_remove(repo.path(), &path).is_err());
        assert!(path.exists());
    }

    #[test]
    fn removing_a_clean_worktree_keeps_the_branch_and_can_be_reopened_at_the_same_path() {
        let (repo, _wt, path) = repo_with_worktree();

        worktree_remove(repo.path(), &path).unwrap();
        assert!(!path.exists());

        worktree_add_existing(repo.path(), "feature/x", &path).unwrap();
        assert_eq!(
            run_git(&path, &["branch", "--show-current"]).unwrap(),
            "feature/x"
        );
    }

    #[test]
    fn a_wip_commit_makes_the_folder_removable() {
        let (repo, _wt, path) = repo_with_worktree();
        fs::write(path.join("new.txt"), "wip").unwrap();

        run_git(&path, &["add", "-A"]).unwrap();
        run_git(&path, &["commit", "-m", "wip: rate limit"]).unwrap();

        assert!(status_porcelain(&path).unwrap().is_empty());
        worktree_remove(repo.path(), &path).unwrap();
    }

    fn repo_ignoring_env_and_node_modules() -> TempDir {
        let dir = TempDir::new().unwrap();
        git(dir.path(), &["init", "-b", "main"]);
        git(dir.path(), &["config", "user.email", "test@example.com"]);
        git(dir.path(), &["config", "user.name", "Test"]);
        git(dir.path(), &["config", "commit.gpgsign", "false"]);
        fs::write(dir.path().join(".gitignore"), ".env\nnode_modules/\n").unwrap();
        fs::write(dir.path().join("a.txt"), "a").unwrap();
        git(dir.path(), &["add", "-A"]);
        git(dir.path(), &["commit", "-m", "init"]);
        dir
    }

    fn add_ignored_files(path: &Path) {
        fs::write(path.join(".env"), "SECRET=1").unwrap();
        fs::create_dir(path.join("node_modules")).unwrap();
        fs::write(path.join("node_modules").join("dep.js"), "x").unwrap();
    }

    #[test]
    fn lists_ignored_files_and_folders() {
        let repo = repo_ignoring_env_and_node_modules();
        let wt = TempDir::new().unwrap();
        let path = wt.path().join("one");
        worktree_add_new(repo.path(), "main", "feature/x", &path).unwrap();
        assert!(ignored_paths(&path).unwrap().is_empty());

        add_ignored_files(&path);

        let mut ignored = ignored_paths(&path).unwrap();
        ignored.sort();
        assert_eq!(ignored, vec![".env", "node_modules/"]);
    }

    #[test]
    fn the_guarded_remove_refuses_to_delete_ignored_files_silently() {
        let repo = repo_ignoring_env_and_node_modules();
        let wt = TempDir::new().unwrap();
        let path = wt.path().join("one");
        worktree_add_new(repo.path(), "main", "feature/x", &path).unwrap();
        add_ignored_files(&path);

        match worktree_remove_guarded(repo.path(), &path, false) {
            Err(RemoveError::IgnoredFiles(list)) => assert_eq!(list.len(), 2),
            other => panic!("expected the ignored files to be reported, got {other:?}"),
        }
        assert!(path.join(".env").exists(), "nothing was deleted");
    }

    #[test]
    fn the_guarded_remove_proceeds_once_the_loss_is_accepted_or_there_is_nothing_to_lose() {
        let repo = repo_ignoring_env_and_node_modules();
        let wt = TempDir::new().unwrap();
        let clean = wt.path().join("clean");
        worktree_add_new(repo.path(), "main", "feature/clean", &clean).unwrap();
        worktree_remove_guarded(repo.path(), &clean, false).unwrap();
        assert!(!clean.exists());

        let with_env = wt.path().join("with-env");
        worktree_add_new(repo.path(), "main", "feature/env", &with_env).unwrap();
        add_ignored_files(&with_env);
        worktree_remove_guarded(repo.path(), &with_env, true).unwrap();
        assert!(!with_env.exists());
    }
}
