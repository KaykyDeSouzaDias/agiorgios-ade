//! Save session (backend half) and the read-only health report for the cleanup list.
//!
//! The caller kills the session's whole process tree and waits for it to exit BEFORE calling
//! [`save_session`]: a process still holding the folder makes git half-remove it (architecture.md,
//! risk 3). The permission-denied retry below only covers the short window after the kill.

use super::worktrees::{is_registered, local_branch_exists, remotes};
use super::{
    GitError, RemoveError, ignored_paths, run_git, status_porcelain, worktree_remove_guarded,
};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

const REMOVE_ATTEMPTS: u32 = 6;
const REMOVE_DELAY: Duration = Duration::from_millis(500);

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveRequest {
    pub repo: PathBuf,
    pub worktree: PathBuf,
    /// Used for the WIP commit message: `wip: <session name>`.
    pub session_name: String,
    /// The user saw the list of ignored files that will be deleted and agreed.
    #[serde(default)]
    pub accept_ignored_loss: bool,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SaveResult {
    /// A WIP commit was made because the worktree had uncommitted changes.
    pub committed: bool,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum SaveError {
    /// Nothing was changed: show the list, and call again with `acceptIgnoredLoss`.
    IgnoredFiles {
        paths: Vec<String>,
    },
    /// The folder exists but git does not list it as a worktree of this repo; nothing is touched.
    NotAWorktree {
        path: String,
        /// Names of what is left in the folder (capped), so the user sees what to delete by hand.
        leftovers: Vec<String>,
    },
    Git {
        message: String,
    },
}

impl From<GitError> for SaveError {
    fn from(error: GitError) -> Self {
        SaveError::Git { message: error.0 }
    }
}

/// Errors that usually clear up a moment after the last process holding the folder exits.
fn is_transient_lock(error: &GitError) -> bool {
    // Windows words the sharing violation in the user's language, so its code is matched too:
    // 5 = access denied, 32 = sharing violation, 33 = lock violation, 145 = directory not empty.
    const SIGNS: [&str; 10] = [
        "os error 5)",
        "os error 32)",
        "os error 33)",
        "os error 145)",
        "permission denied",
        "access is denied",
        "directory not empty",
        "directory is not empty",
        "being used by another process",
        "device or resource busy",
    ];
    let text = error.0.to_lowercase();
    SIGNS.iter().any(|sign| text.contains(sign))
}

/// Runs `op(attempt)` (0-based), retrying after `delay` while it fails with a transient lock error.
fn retry_on_transient_lock(
    attempts: u32,
    delay: Duration,
    mut op: impl FnMut(u32) -> Result<(), GitError>,
) -> Result<(), GitError> {
    let mut attempt = 0;
    loop {
        match op(attempt) {
            Err(e) if is_transient_lock(&e) && attempt + 1 < attempts => {
                std::thread::sleep(delay);
                attempt += 1;
            }
            other => return other,
        }
    }
}

/// Deletes what a half-failed `git worktree remove` left behind. A folder with a `.git` directory
/// is a real repository, never a worktree (those have a `.git` file), so it is never deleted.
fn delete_leftover(repo: &Path, path: &Path) -> Result<(), GitError> {
    if path.join(".git").is_dir() {
        return Err(GitError(format!(
            "refusing to delete {}: it contains a .git directory",
            path.display()
        )));
    }
    if path.exists() {
        fs::remove_dir_all(path)
            .map_err(|e| GitError(format!("could not delete {}: {e}", path.display())))?;
    }
    run_git(repo, &["worktree", "prune"]).map(|_| ())
}

/// One removal attempt. After a transient lock error git has often already unregistered the
/// worktree and left the folder behind, so a retry finishes the job, but only for a folder that WAS
/// registered when Save began and no longer is: an unregistered folder is never deleted.
fn remove_attempt(
    repo: &Path,
    path: &Path,
    attempt: u32,
    accept: bool,
    was_registered: bool,
) -> Result<(), GitError> {
    if attempt > 0 && was_registered && !is_registered(repo, path)? {
        return delete_leftover(repo, path);
    }
    // The guard runs again here: ignored files created since the check must not vanish either.
    worktree_remove_guarded(repo, path, accept).map_err(|e| match e {
        RemoveError::Git(e) => e,
        RemoveError::IgnoredFiles(paths) => GitError(format!(
            "ignored files appeared before removal: {}",
            paths.join(", ")
        )),
    })
}

/// The WIP commit must never be blocked by the user's hooks or signing, and must work without a
/// configured identity.
fn wip_commit(worktree: &Path, session_name: &str) -> Result<(), GitError> {
    let mut args: Vec<String> = vec!["-c".into(), "commit.gpgsign=false".into()];
    for (key, fallback) in [
        ("user.name", "Agiorgios"),
        ("user.email", "agiorgios@localhost"),
    ] {
        if run_git(worktree, &["config", "--get", key]).is_err() {
            args.extend(["-c".into(), format!("{key}={fallback}")]);
        }
    }
    args.extend([
        "commit".into(),
        "--no-verify".into(),
        "-m".into(),
        format!("wip: {session_name}"),
    ]);
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    run_git(worktree, &args).map(|_| ())
}

/// Most names listed to the user; the folder rarely holds more than a crash dump or two.
const LEFTOVERS_SHOWN: usize = 20;

fn leftover_names(path: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(path)
        .map(|entries| {
            entries
                .flatten()
                .map(|e| e.file_name().to_string_lossy().into_owned())
                .collect()
        })
        .unwrap_or_default();
    names.sort();
    names.truncate(LEFTOVERS_SHOWN);
    names
}

fn is_empty_dir(path: &Path) -> bool {
    fs::read_dir(path).is_ok_and(|mut entries| entries.next().is_none())
}

/// Save: refuse unless the ignored-file loss is accepted, WIP-commit if dirty, then remove the
/// worktree. The branch is kept. Calling it again for a worktree that is already gone is a no-op.
pub fn save_session(req: &SaveRequest) -> Result<SaveResult, SaveError> {
    let (repo, path) = (req.repo.as_path(), req.worktree.as_path());
    if !path.exists() {
        run_git(repo, &["worktree", "prune"])?;
        return Ok(SaveResult { committed: false });
    }
    let was_registered = is_registered(repo, path)?;
    if !was_registered {
        // An EMPTY folder is what a half-failed earlier Save leaves behind (git unregistered the
        // worktree and deleted its files, but a dying process still held the folder itself).
        // Nothing can be lost by removing it, so the session can be saved instead of staying stuck.
        if is_empty_dir(path) {
            retry_on_transient_lock(REMOVE_ATTEMPTS, REMOVE_DELAY, |_| {
                fs::remove_dir(path)
                    .map_err(|e| GitError(format!("could not delete {}: {e}", path.display())))
            })?;
            run_git(repo, &["worktree", "prune"])?;
            return Ok(SaveResult { committed: false });
        }
        return Err(SaveError::NotAWorktree {
            path: path.to_string_lossy().into_owned(),
            leftovers: leftover_names(path),
        });
    }
    if !req.accept_ignored_loss {
        let paths = ignored_paths(path)?;
        if !paths.is_empty() {
            return Err(SaveError::IgnoredFiles { paths });
        }
    }
    let committed = !status_porcelain(path)?.is_empty();
    if committed {
        run_git(path, &["add", "-A"])?;
        wip_commit(path, &req.session_name)?;
    }
    retry_on_transient_lock(REMOVE_ATTEMPTS, REMOVE_DELAY, |attempt| {
        remove_attempt(repo, path, attempt, req.accept_ignored_loss, was_registered)
    })?;
    Ok(SaveResult { committed })
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthRequest {
    pub repo: PathBuf,
    pub worktree: PathBuf,
    pub branch: String,
    /// Current time in Unix seconds (the caller's clock, so the result is testable).
    pub now_unix: i64,
}

/// What the cleanup list shows for a session. Read-only.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SessionHealth {
    pub worktree_exists: bool,
    /// The repo has at least one remote configured.
    pub has_remote: bool,
    /// Size of the worktree folder in bytes (0 when it does not exist).
    pub size_bytes: u64,
    /// Uncommitted changes in the worktree.
    pub dirty: bool,
    /// Commits of the branch that exist on no remote. Uses the local remote-tracking refs as they
    /// are: nothing is fetched, so it can lag behind the real remote.
    pub unpushed_commits: u32,
    /// `has_remote && unpushed_commits == 0`: without a remote nothing counts as pushed.
    pub pushed: bool,
    /// Whole days since the last commit on the branch.
    pub days_idle: u64,
}

fn dir_size(path: &Path) -> u64 {
    let Ok(entries) = fs::read_dir(path) else {
        return 0;
    };
    entries
        .flatten()
        .map(|entry| match entry.metadata() {
            Ok(meta) if meta.is_dir() && !meta.is_symlink() => dir_size(&entry.path()),
            Ok(meta) if meta.is_file() => meta.len(),
            _ => 0,
        })
        .sum()
}

pub fn session_health(req: &HealthRequest) -> Result<SessionHealth, GitError> {
    let repo = req.repo.as_path();
    if !local_branch_exists(repo, &req.branch) {
        return Err(GitError(format!("branch not found: {}", req.branch)));
    }
    let reference = format!("refs/heads/{}", req.branch);
    let unpushed = run_git(
        repo,
        &["rev-list", "--count", &reference, "--not", "--remotes"],
    )?;
    let last_commit = run_git(repo, &["log", "-1", "--format=%ct", &reference])?;
    let last_commit: i64 = last_commit.parse().unwrap_or(req.now_unix);
    let worktree_exists = req.worktree.exists();
    let unpushed_commits: u32 = unpushed.parse().unwrap_or(0);
    let has_remote = !remotes(repo)?.is_empty();
    Ok(SessionHealth {
        worktree_exists,
        has_remote,
        size_bytes: if worktree_exists {
            dir_size(&req.worktree)
        } else {
            0
        },
        dirty: worktree_exists && !status_porcelain(&req.worktree)?.is_empty(),
        unpushed_commits,
        pushed: has_remote && unpushed_commits == 0,
        days_idle: (req.now_unix - last_commit).max(0) as u64 / 86_400,
    })
}

#[cfg(test)]
mod tests {
    use super::super::funnel::{BranchSource, NewSessionRequest, new_session};
    use super::super::testutil::*;
    use super::*;
    use std::cell::Cell;
    use tempfile::TempDir;

    /// A repo plus an open session worktree `feature/x`.
    fn session() -> (TempDir, TempDir, PathBuf) {
        let repo = repo();
        let root = TempDir::new().unwrap();
        let result = new_session(&NewSessionRequest {
            repo: repo.path().to_path_buf(),
            root: root.path().to_path_buf(),
            workspace_slug: "work".into(),
            base: "main".into(),
            branch: "feature/x".into(),
            source: BranchSource::New,
            continue_on_pull_failure: false,
            copy_ignored: Vec::new(),
        })
        .unwrap();
        (repo, root, PathBuf::from(result.worktree))
    }

    fn save_request(repo: &TempDir, worktree: &Path, accept: bool) -> SaveRequest {
        SaveRequest {
            repo: repo.path().to_path_buf(),
            worktree: worktree.to_path_buf(),
            session_name: "rate limit".into(),
            accept_ignored_loss: accept,
        }
    }

    #[test]
    fn a_dirty_worktree_gets_a_wip_commit_and_is_removed_keeping_the_branch() {
        let (repo, _root, wt) = session();
        fs::write(wt.join("new.txt"), "wip").unwrap();

        let result = save_session(&save_request(&repo, &wt, false)).unwrap();

        assert!(result.committed);
        assert!(!wt.exists());
        assert_eq!(
            git(repo.path(), &["log", "-1", "--format=%s", "feature/x"]),
            "wip: rate limit"
        );
    }

    #[test]
    fn a_clean_worktree_is_removed_without_a_commit() {
        let (repo, _root, wt) = session();
        let before = git(repo.path(), &["rev-parse", "feature/x"]);

        let result = save_session(&save_request(&repo, &wt, false)).unwrap();

        assert!(!result.committed);
        assert!(!wt.exists());
        assert_eq!(git(repo.path(), &["rev-parse", "feature/x"]), before);
    }

    #[test]
    fn ignored_files_block_the_save_until_the_loss_is_accepted_and_nothing_changes_meanwhile() {
        let (repo, _root, wt) = session();
        fs::write(wt.join(".env"), "SECRET=1").unwrap();
        fs::write(wt.join("new.txt"), "wip").unwrap();
        let before = git(repo.path(), &["rev-parse", "feature/x"]);

        let err = save_session(&save_request(&repo, &wt, false)).unwrap_err();

        assert_eq!(
            err,
            SaveError::IgnoredFiles {
                paths: vec![".env".into()]
            }
        );
        assert!(wt.join(".env").exists());
        assert_eq!(git(repo.path(), &["rev-parse", "feature/x"]), before);
        assert!(!status_porcelain(&wt).unwrap().is_empty(), "no commit yet");

        assert!(
            save_session(&save_request(&repo, &wt, true))
                .unwrap()
                .committed
        );
        assert!(!wt.exists());
    }

    #[test]
    fn saving_a_worktree_that_is_already_gone_is_a_no_op() {
        let (repo, _root, wt) = session();
        save_session(&save_request(&repo, &wt, false)).unwrap();
        let again = save_session(&save_request(&repo, &wt, false)).unwrap();
        assert!(!again.committed);
    }

    #[test]
    fn retries_only_while_the_error_is_permission_denied() {
        let calls = Cell::new(0);
        let result = retry_on_transient_lock(5, Duration::ZERO, |_| {
            calls.set(calls.get() + 1);
            if calls.get() < 3 {
                Err(GitError("fatal: failed: Permission denied".into()))
            } else {
                Ok(())
            }
        });
        assert!(result.is_ok());
        assert_eq!(calls.get(), 3);

        calls.set(0);
        let other = retry_on_transient_lock(5, Duration::ZERO, |_| {
            calls.set(calls.get() + 1);
            Err(GitError("fatal: not a working tree".into()))
        });
        assert!(other.is_err());
        assert_eq!(calls.get(), 1);

        calls.set(0);
        let always = retry_on_transient_lock(3, Duration::ZERO, |_| {
            calls.set(calls.get() + 1);
            Err(GitError("Permission denied".into()))
        });
        assert!(always.is_err());
        assert_eq!(calls.get(), 3);
    }

    #[test]
    fn a_retry_finishes_a_half_removed_worktree_but_the_first_attempt_never_deletes_strangers() {
        let (repo, _root, wt) = session();
        let stranger = TempDir::new().unwrap();
        assert!(remove_attempt(repo.path(), stranger.path(), 0, false, true).is_err());
        assert!(stranger.path().exists());

        git(repo.path(), &["worktree", "remove", "--force", &path(&wt)]);
        fs::create_dir_all(&wt).unwrap();
        fs::write(wt.join("left.txt"), "x").unwrap();
        remove_attempt(repo.path(), &wt, 1, false, true).unwrap();
        assert!(!wt.exists());
    }

    #[test]
    fn health_reports_size_dirty_pushed_and_idle_days() {
        let (repo, _root, wt) = session();
        fs::write(wt.join("big.txt"), vec![b'x'; 5000]).unwrap();
        let now = git(&wt, &["log", "-1", "--format=%ct"])
            .parse::<i64>()
            .unwrap();
        let request = |now_unix| HealthRequest {
            repo: repo.path().to_path_buf(),
            worktree: wt.clone(),
            branch: "feature/x".into(),
            now_unix,
        };

        let health = session_health(&request(now + 3 * 86_400 + 10)).unwrap();

        assert!(health.worktree_exists && health.dirty);
        assert!(health.size_bytes >= 5000);
        assert_eq!(health.days_idle, 3);
        assert!(!health.has_remote && !health.pushed);
        assert_eq!(health.unpushed_commits, 1);

        git(&wt, &["add", "-A"]);
        git(&wt, &["commit", "-m", "more"]);
        let health = session_health(&request(now)).unwrap();
        assert!(!health.dirty);
        assert_eq!(health.days_idle, 0);
    }

    #[test]
    fn health_of_a_saved_session_and_of_pushed_work() {
        let remote = with_origin();
        let wt_root = TempDir::new().unwrap();
        let wt = wt_root.path().join("gone");
        git(remote.clone.path(), &["branch", "feature/x"]);
        let request = HealthRequest {
            repo: remote.clone.path().to_path_buf(),
            worktree: wt,
            branch: "feature/x".into(),
            now_unix: 0,
        };

        let saved = session_health(&request).unwrap();
        assert!(!saved.worktree_exists && !saved.dirty);
        assert_eq!(saved.size_bytes, 0);
        assert!(
            saved.has_remote && saved.pushed,
            "same commit as origin/main"
        );

        git(remote.clone.path(), &["checkout", "feature/x"]);
        commit_file(remote.clone.path(), "unpushed.txt");
        let unpushed = session_health(&request).unwrap();
        assert!(!unpushed.pushed);
        assert_eq!(unpushed.unpushed_commits, 1);
    }

    #[test]
    fn health_rejects_an_unknown_branch() {
        let (repo, _root, wt) = session();
        let request = HealthRequest {
            repo: repo.path().to_path_buf(),
            worktree: wt,
            branch: "nope".into(),
            now_unix: 0,
        };
        assert!(session_health(&request).is_err());
    }

    #[test]
    fn an_unregistered_folder_is_never_deleted_even_with_a_git_directory() {
        let (repo, _root, _wt) = session();
        let stranger = TempDir::new().unwrap();
        git(stranger.path(), &["init", "-b", "main"]);
        fs::write(stranger.path().join("precious.txt"), "x").unwrap();

        let err = save_session(&save_request(&repo, stranger.path(), true)).unwrap_err();

        assert!(matches!(err, SaveError::NotAWorktree { .. }));
        assert!(stranger.path().join("precious.txt").exists());
        // Even the retry path refuses a folder that holds a .git directory.
        assert!(delete_leftover(repo.path(), stranger.path()).is_err());
        assert!(stranger.path().join(".git").exists());
    }

    #[test]
    fn an_empty_leftover_folder_is_removed_so_the_session_can_be_saved() {
        let (repo, _root, wt) = session();
        // What a half-failed Save leaves: git forgot the worktree, the empty folder stayed.
        run_git(
            repo.path(),
            &["worktree", "remove", "--force", wt.to_str().unwrap()],
        )
        .unwrap();
        fs::create_dir_all(&wt).unwrap();

        let result = save_session(&save_request(&repo, &wt, false)).unwrap();

        assert!(!result.committed);
        assert!(!wt.exists());
        assert_eq!(
            git(repo.path(), &["branch", "--list", "feature/x"]).trim(),
            "feature/x"
        );
    }

    #[test]
    fn a_folder_with_only_a_stray_file_is_refused_and_the_file_is_named() {
        let (repo, _root, wt) = session();
        git(repo.path(), &["worktree", "remove", "--force", &path(&wt)]);
        fs::create_dir_all(&wt).unwrap();
        fs::write(wt.join("bash.exe.stackdump"), "crash").unwrap();

        let err = save_session(&save_request(&repo, &wt, false)).unwrap_err();

        match err {
            SaveError::NotAWorktree { leftovers, .. } => {
                assert_eq!(leftovers, vec!["bash.exe.stackdump".to_string()]);
            }
            other => panic!("expected NotAWorktree, got {other:?}"),
        }
        assert!(wt.join("bash.exe.stackdump").exists(), "nothing is deleted");
    }

    #[test]
    fn the_wip_commit_ignores_failing_hooks_and_missing_identity() {
        let (repo, _root, wt) = session();
        let hooks = repo.path().join(".git").join("hooks");
        fs::create_dir_all(&hooks).unwrap();
        fs::write(hooks.join("pre-commit"), "#!/bin/sh\nexit 1\n").unwrap();
        let _ = run_git(repo.path(), &["config", "--unset", "user.name"]);
        let _ = run_git(repo.path(), &["config", "--unset", "user.email"]);
        fs::write(wt.join("new.txt"), "wip").unwrap();

        assert!(
            save_session(&save_request(&repo, &wt, false))
                .unwrap()
                .committed
        );
        assert_eq!(
            git(repo.path(), &["log", "-1", "--format=%s", "feature/x"]),
            "wip: rate limit"
        );
    }

    #[test]
    fn windows_lock_messages_are_retried_too() {
        for text in [
            "error: failed to delete: Directory not empty",
            "The process cannot access the file because it is being used by another process",
            "Device or resource busy",
            "Access is denied. (os error 5)",
            "could not delete C:\\wt: O arquivo já está sendo usado por outro processo. (os error 32)",
        ] {
            assert!(is_transient_lock(&GitError(text.into())), "{text}");
        }
        assert!(!is_transient_lock(&GitError("not a working tree".into())));
    }

    #[test]
    fn a_leftover_folder_is_deleted_only_when_it_was_registered() {
        let (repo, _root, wt) = session();
        git(repo.path(), &["worktree", "remove", "--force", &path(&wt)]);
        fs::create_dir_all(&wt).unwrap();
        assert!(remove_attempt(repo.path(), &wt, 1, false, false).is_err());
        assert!(wt.exists());
    }
}
