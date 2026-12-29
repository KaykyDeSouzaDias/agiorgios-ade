//! The funnel's two "open a worktree" actions: New session and Resume session.
//! The app never merges and never pushes: the only thing it ever does to a base branch is a
//! fast-forward-only pull, and a failure of that is shown to the user, not hidden.

use super::ignored_copy::copy_ignored;
use super::worktrees::{check_branch_name, checked_out_at, local_branch_exists, remotes};
use super::{GitError, run_git, run_git_network, worktree_add_existing, worktree_add_new};
// Resume runs the user's preparation command, so this module depends on `prepare` on purpose.
use crate::prepare;
use crate::store::paths::worktree_path;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::time::Duration;

/// Longest a `pull` or `fetch` may take before it is stopped and reported.
const NETWORK_TIMEOUT: Duration = Duration::from_secs(120);

/// Where the session's branch comes from.
#[derive(Debug, Default, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum BranchSource {
    /// Create `branch` from the base.
    #[default]
    New,
    /// The branch already exists locally.
    Existing,
    /// Fetch `branch` from `remote` and track it.
    Remote { remote: String },
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewSessionRequest {
    /// The main repo folder; it stays on the base branch.
    pub repo: PathBuf,
    /// The app's root folder (worktrees go under `<root>\wt`). The command sets it from the store,
    /// so the frontend never sends it.
    #[serde(default)]
    pub root: PathBuf,
    /// The workspace's immutable slug (`Workspace.slug`), not its display name.
    pub workspace_slug: String,
    /// Always typed by the user, never defaulted.
    pub base: String,
    pub branch: String,
    #[serde(default)]
    pub source: BranchSource,
    /// Open from the local base even though `git pull --ff-only` failed.
    #[serde(default)]
    pub continue_on_pull_failure: bool,
    /// Git-ignored paths of the repo to copy into the new worktree (ADR 0019).
    #[serde(default)]
    pub copy_ignored: Vec<String>,
}

/// Result of `git pull --ff-only` on the base, for the UI to show.
#[derive(Debug, Serialize, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum PullOutcome {
    Ok,
    /// The base has no upstream (a repo without a remote), so there was nothing to pull.
    Skipped,
    Failed {
        reason: String,
    },
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NewSessionResult {
    pub worktree: String,
    pub pull: PullOutcome,
    /// Ignored paths the user asked for that are not in the worktree; the session still opens.
    pub not_copied: Vec<String>,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum FunnelError {
    InvalidName {
        name: String,
    },
    BaseNotFound,
    /// The main repo is on another branch, so a pull would update the wrong one.
    RepoNotOnBase {
        current: String,
    },
    /// `git pull --ff-only` failed; retry with `continueOnPullFailure` to use the local base.
    PullFailed {
        reason: String,
    },
    BranchExists,
    BranchNotFound,
    /// A branch lives in one worktree at a time.
    BranchCheckedOut {
        path: String,
    },
    PathExists {
        path: String,
    },
    /// A conversation's folder is not (or no longer) inside a git repository.
    NotARepository,
    /// The repository has no commit: converting needs the user's consent to an empty first one.
    NeedsInitialCommit,
    Git {
        message: String,
    },
}

impl From<GitError> for FunnelError {
    fn from(error: GitError) -> Self {
        FunnelError::Git { message: error.0 }
    }
}

fn pull_base(repo: &Path) -> Result<PullOutcome, GitError> {
    if remotes(repo)?.is_empty() {
        return Ok(PullOutcome::Skipped);
    }
    if run_git(repo, &["rev-parse", "--abbrev-ref", "@{upstream}"]).is_err() {
        return Ok(PullOutcome::Failed {
            reason: "no upstream".into(),
        });
    }
    Ok(
        match run_git_network(repo, &["pull", "--ff-only"], NETWORK_TIMEOUT) {
            Ok(_) => PullOutcome::Ok,
            Err(e) => PullOutcome::Failed { reason: e.0 },
        },
    )
}

/// The one path function of the app (`store::paths`, ADR 0010): the workspace is its immutable
/// slug, and branches that sanitize alike (`a/b`, `a-b`) share a folder.
fn session_path(root: &Path, slug: &str, repo: &Path, branch: &str) -> PathBuf {
    worktree_path(root, slug, &repo.to_string_lossy(), branch)
}

/// The remote must be one the repo already has configured.
fn check_remote(repo: &Path, remote: &str) -> Result<(), FunnelError> {
    if remote.starts_with('-') || !remotes(repo)?.iter().any(|r| r == remote) {
        return Err(FunnelError::InvalidName {
            name: remote.to_string(),
        });
    }
    Ok(())
}

/// Fetches `branch` from `remote` and opens it as a new local branch tracking the remote one.
fn add_tracking(repo: &Path, remote: &str, branch: &str, path: &Path) -> Result<(), FunnelError> {
    check_remote(repo, remote)?;
    run_git_network(repo, &["fetch", "--", remote, branch], NETWORK_TIMEOUT)?;
    let upstream = format!("{remote}/{branch}");
    let path = path.to_string_lossy();
    run_git(
        repo,
        &["worktree", "add", "--track", "-b", branch, &path, &upstream],
    )?;
    Ok(())
}

fn check_free_path(path: &Path) -> Result<(), FunnelError> {
    if path.exists() {
        return Err(FunnelError::PathExists {
            path: path.to_string_lossy().into_owned(),
        });
    }
    Ok(())
}

/// Opens an existing local branch, refusing one that is checked out elsewhere.
fn open_local(repo: &Path, branch: &str, path: &Path) -> Result<(), FunnelError> {
    if let Some(other) = checked_out_at(repo, branch)? {
        return Err(FunnelError::BranchCheckedOut { path: other });
    }
    Ok(worktree_add_existing(repo, branch, path)?)
}

fn check_base(repo: &Path, base: &str) -> Result<(), FunnelError> {
    if !check_branch_name(repo, base) {
        return Err(FunnelError::InvalidName {
            name: base.to_string(),
        });
    }
    if !local_branch_exists(repo, base) {
        return Err(FunnelError::BaseNotFound);
    }
    let current = run_git(repo, &["branch", "--show-current"])?;
    if current != base {
        return Err(FunnelError::RepoNotOnBase { current });
    }
    Ok(())
}

/// Cheap refusals that must come before the network is touched.
fn precheck_source(repo: &Path, branch: &str, source: &BranchSource) -> Result<(), FunnelError> {
    let exists = local_branch_exists(repo, branch);
    match source {
        BranchSource::New if exists => Err(FunnelError::BranchExists),
        BranchSource::New => Ok(()),
        BranchSource::Existing if !exists => Err(FunnelError::BranchNotFound),
        BranchSource::Existing => match checked_out_at(repo, branch)? {
            Some(path) => Err(FunnelError::BranchCheckedOut { path }),
            None => Ok(()),
        },
        BranchSource::Remote { .. } if exists => Err(FunnelError::BranchExists),
        BranchSource::Remote { remote } => check_remote(repo, remote),
    }
}

/// Step 2 of the funnel: pull the base, then create the worktree for the session branch.
/// Nothing is created when the pull fails unless the caller opted to continue from the local base.
pub fn new_session(req: &NewSessionRequest) -> Result<NewSessionResult, FunnelError> {
    let repo = req.repo.as_path();
    if !check_branch_name(repo, &req.branch) {
        return Err(FunnelError::InvalidName {
            name: req.branch.clone(),
        });
    }
    check_base(repo, &req.base)?;
    let path = session_path(&req.root, &req.workspace_slug, repo, &req.branch);
    check_free_path(&path)?;
    // Stale registrations (a folder deleted by hand) must not look like a branch in use.
    let _ = run_git(repo, &["worktree", "prune"]);
    precheck_source(repo, &req.branch, &req.source)?;
    let pull = pull_base(repo)?;
    if let PullOutcome::Failed { reason } = &pull
        && !req.continue_on_pull_failure
    {
        return Err(FunnelError::PullFailed {
            reason: reason.clone(),
        });
    }
    match &req.source {
        BranchSource::New => worktree_add_new(repo, &req.base, &req.branch, &path)?,
        BranchSource::Existing => worktree_add_existing(repo, &req.branch, &path)?,
        BranchSource::Remote { remote } => add_tracking(repo, remote, &req.branch, &path)?,
    }
    Ok(NewSessionResult {
        not_copied: copy_ignored(repo, &path, &req.copy_ignored),
        worktree: path.to_string_lossy().into_owned(),
        pull,
    })
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResumeRequest {
    pub repo: PathBuf,
    /// Set by the command from the store, like in [`NewSessionRequest`].
    #[serde(default)]
    pub root: PathBuf,
    /// The workspace's immutable slug (`Workspace.slug`), not its display name.
    pub workspace_slug: String,
    pub branch: String,
    /// Used only when the local branch is gone (for example deleted after a push).
    pub remote: Option<String>,
    /// The user's own preset command; empty means none. Never read from the repo.
    #[serde(default)]
    pub prepare_command: String,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum PrepareOutcome {
    Skipped,
    Ok {
        output: String,
    },
    /// Reported to the user; the session still opens (ADR 0008).
    Failed {
        reason: String,
    },
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResumeResult {
    pub worktree: String,
    pub prepare: PrepareOutcome,
}

fn prepare_worktree(path: &Path, repo: &Path, command: &str) -> PrepareOutcome {
    if command.trim().is_empty() {
        return PrepareOutcome::Skipped;
    }
    match prepare::run(path, repo, command) {
        Ok(output) => PrepareOutcome::Ok { output },
        Err(e) => PrepareOutcome::Failed { reason: e.0 },
    }
}

/// Resume: recreate the worktree at the same path and run the preparation command.
/// No `git pull`: the session's branch is the user's own to update.
pub fn resume_session(req: &ResumeRequest) -> Result<ResumeResult, FunnelError> {
    let repo = req.repo.as_path();
    if !check_branch_name(repo, &req.branch) {
        return Err(FunnelError::InvalidName {
            name: req.branch.clone(),
        });
    }
    let path = session_path(&req.root, &req.workspace_slug, repo, &req.branch);
    check_free_path(&path)?;
    let _ = run_git(repo, &["worktree", "prune"]);
    match (local_branch_exists(repo, &req.branch), &req.remote) {
        (true, _) => open_local(repo, &req.branch, &path)?,
        (false, Some(remote)) => add_tracking(repo, remote, &req.branch, &path)?,
        (false, None) => return Err(FunnelError::BranchNotFound),
    }
    Ok(ResumeResult {
        worktree: path.to_string_lossy().into_owned(),
        prepare: prepare_worktree(&path, repo, &req.prepare_command),
    })
}

#[cfg(test)]
mod tests {
    use super::super::testutil::*;
    use super::*;
    use std::fs;
    use tempfile::TempDir;

    fn request(repo: &Path, root: &Path, branch: &str) -> NewSessionRequest {
        NewSessionRequest {
            repo: repo.to_path_buf(),
            root: root.to_path_buf(),
            workspace_slug: "work".into(),
            base: "main".into(),
            branch: branch.into(),
            source: BranchSource::New,
            continue_on_pull_failure: false,
            copy_ignored: Vec::new(),
        }
    }

    fn resume_request(repo: &Path, root: &Path, branch: &str) -> ResumeRequest {
        ResumeRequest {
            repo: repo.to_path_buf(),
            root: root.to_path_buf(),
            workspace_slug: "work".into(),
            branch: branch.into(),
            remote: None,
            prepare_command: String::new(),
        }
    }

    #[test]
    fn creates_the_branch_at_the_deterministic_path_and_leaves_the_repo_on_main() {
        let repo = repo();
        let root = TempDir::new().unwrap();

        let result = new_session(&request(repo.path(), root.path(), "feature/rate-limit")).unwrap();

        let expected = session_path(root.path(), "work", repo.path(), "feature/rate-limit");
        assert_eq!(Path::new(&result.worktree), expected);
        assert_eq!(result.pull, PullOutcome::Skipped);
        assert_eq!(
            git(&expected, &["branch", "--show-current"]),
            "feature/rate-limit"
        );
        assert_eq!(git(repo.path(), &["branch", "--show-current"]), "main");
    }

    #[test]
    fn copies_the_chosen_ignored_files_into_the_new_worktree() {
        let repo = repo();
        fs::write(repo.path().join(".env"), "SECRET=1").unwrap();
        let root = TempDir::new().unwrap();
        let mut req = request(repo.path(), root.path(), "feature/x");
        req.copy_ignored = vec![".env".into()];

        let result = new_session(&req).unwrap();

        assert!(result.not_copied.is_empty());
        assert!(Path::new(&result.worktree).join(".env").exists());
    }

    #[test]
    fn two_sessions_of_the_same_repo_can_be_open_at_once() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        new_session(&request(repo.path(), root.path(), "feature/one")).unwrap();
        new_session(&request(repo.path(), root.path(), "feature/two")).unwrap();
    }

    #[test]
    fn works_when_root_and_repo_paths_contain_spaces() {
        let parent = TempDir::new().unwrap();
        let repo = parent.path().join("my repo");
        repo_at(&repo);
        let root = parent.path().join("my root");

        let result = new_session(&request(&repo, &root, "fix/a-b")).unwrap();

        assert!(Path::new(&result.worktree).join("a.txt").exists());
        assert!(result.worktree.contains("my-repo-fix-a-b"));
    }

    #[test]
    fn the_base_must_exist_and_be_checked_out_in_the_repo() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        let mut req = request(repo.path(), root.path(), "feature/x");
        req.base = "develop".into();
        assert_eq!(new_session(&req).unwrap_err(), FunnelError::BaseNotFound);

        git(repo.path(), &["branch", "develop"]);
        assert_eq!(
            new_session(&req).unwrap_err(),
            FunnelError::RepoNotOnBase {
                current: "main".into()
            }
        );
    }

    #[test]
    fn rejects_invalid_branch_names_and_option_lookalikes() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        for bad in ["--force", "a b", "x..y", ""] {
            let err = new_session(&request(repo.path(), root.path(), bad)).unwrap_err();
            assert!(matches!(err, FunnelError::InvalidName { .. }), "{bad}");
        }
    }

    #[test]
    fn refuses_a_branch_checked_out_in_another_worktree_or_the_main_repo() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        new_session(&request(repo.path(), root.path(), "feature/x")).unwrap();

        let mut again = request(repo.path(), root.path(), "feature/x");
        again.source = BranchSource::Existing;
        again.workspace_slug = "other".into();
        assert!(matches!(
            new_session(&again).unwrap_err(),
            FunnelError::BranchCheckedOut { .. }
        ));

        let mut main = request(repo.path(), root.path(), "main");
        main.source = BranchSource::Existing;
        assert!(matches!(
            new_session(&main).unwrap_err(),
            FunnelError::BranchCheckedOut { .. }
        ));
    }

    #[test]
    fn refuses_a_new_branch_that_exists_and_an_existing_one_that_does_not() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        git(repo.path(), &["branch", "taken"]);
        assert_eq!(
            new_session(&request(repo.path(), root.path(), "taken")).unwrap_err(),
            FunnelError::BranchExists
        );
        let mut missing = request(repo.path(), root.path(), "nope");
        missing.source = BranchSource::Existing;
        assert_eq!(
            new_session(&missing).unwrap_err(),
            FunnelError::BranchNotFound
        );
    }

    #[test]
    fn opens_an_existing_local_branch() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        git(repo.path(), &["branch", "old"]);
        let mut req = request(repo.path(), root.path(), "old");
        req.source = BranchSource::Existing;
        let result = new_session(&req).unwrap();
        assert_eq!(
            git(Path::new(&result.worktree), &["branch", "--show-current"]),
            "old"
        );
    }

    #[test]
    fn pulls_the_base_fast_forward_before_branching() {
        let remote = with_origin();
        commit_file(remote.pusher.path(), "upstream.txt");
        git(remote.pusher.path(), &["push", "origin", "main"]);
        let root = TempDir::new().unwrap();

        let result = new_session(&request(remote.clone.path(), root.path(), "feature/x")).unwrap();

        assert_eq!(result.pull, PullOutcome::Ok);
        assert!(Path::new(&result.worktree).join("upstream.txt").exists());
    }

    #[test]
    fn a_diverged_base_fails_the_pull_and_creates_nothing_unless_the_user_continues() {
        let remote = with_origin();
        commit_file(remote.pusher.path(), "upstream.txt");
        git(remote.pusher.path(), &["push", "origin", "main"]);
        commit_file(remote.clone.path(), "local.txt");
        let root = TempDir::new().unwrap();
        let mut req = request(remote.clone.path(), root.path(), "feature/x");

        let err = new_session(&req).unwrap_err();
        assert!(matches!(err, FunnelError::PullFailed { .. }), "{err:?}");
        assert!(!root.path().join("wt").exists());

        req.continue_on_pull_failure = true;
        let result = new_session(&req).unwrap();
        assert!(matches!(result.pull, PullOutcome::Failed { .. }));
        assert!(Path::new(&result.worktree).join("local.txt").exists());
        assert!(!Path::new(&result.worktree).join("upstream.txt").exists());
    }

    #[test]
    fn opens_a_remote_branch_tracking_it() {
        let remote = with_origin();
        git(remote.pusher.path(), &["checkout", "-b", "feature/r"]);
        commit_file(remote.pusher.path(), "r.txt");
        git(remote.pusher.path(), &["push", "origin", "feature/r"]);
        let root = TempDir::new().unwrap();
        let mut req = request(remote.clone.path(), root.path(), "feature/r");
        req.source = BranchSource::Remote {
            remote: "origin".into(),
        };

        let result = new_session(&req).unwrap();

        let wt = Path::new(&result.worktree);
        assert!(wt.join("r.txt").exists());
        assert_eq!(
            git(wt, &["rev-parse", "--abbrev-ref", "@{upstream}"]),
            "origin/feature/r"
        );
    }

    #[test]
    fn resume_recreates_the_worktree_at_the_same_path_without_pulling() {
        let remote = with_origin();
        let root = TempDir::new().unwrap();
        let first = new_session(&request(remote.clone.path(), root.path(), "feature/x")).unwrap();
        git(
            remote.clone.path(),
            &["worktree", "remove", &first.worktree],
        );
        commit_file(remote.pusher.path(), "later.txt");
        git(remote.pusher.path(), &["push", "origin", "main"]);

        let resumed = resume_session(&resume_request(
            remote.clone.path(),
            root.path(),
            "feature/x",
        ))
        .unwrap();

        assert_eq!(resumed.worktree, first.worktree);
        assert_eq!(resumed.prepare, PrepareOutcome::Skipped);
        assert!(!Path::new(&resumed.worktree).join("later.txt").exists());
        assert!(
            !remote.clone.path().join("later.txt").exists(),
            "main was not pulled"
        );
    }

    #[test]
    fn resume_refuses_an_occupied_path_and_a_branch_open_elsewhere() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        new_session(&request(repo.path(), root.path(), "feature/x")).unwrap();
        let err = resume_session(&resume_request(repo.path(), root.path(), "feature/x"));
        assert!(matches!(err.unwrap_err(), FunnelError::PathExists { .. }));

        let mut elsewhere = resume_request(repo.path(), root.path(), "feature/x");
        elsewhere.workspace_slug = "other".into();
        assert!(matches!(
            resume_session(&elsewhere).unwrap_err(),
            FunnelError::BranchCheckedOut { .. }
        ));
    }

    #[test]
    fn resume_uses_the_remote_when_the_local_branch_is_gone() {
        let remote = with_origin();
        git(remote.pusher.path(), &["checkout", "-b", "feature/gone"]);
        commit_file(remote.pusher.path(), "g.txt");
        git(remote.pusher.path(), &["push", "origin", "feature/gone"]);
        let root = TempDir::new().unwrap();
        let mut req = resume_request(remote.clone.path(), root.path(), "feature/gone");
        assert_eq!(
            resume_session(&req).unwrap_err(),
            FunnelError::BranchNotFound
        );

        req.remote = Some("origin".into());
        let resumed = resume_session(&req).unwrap();
        assert!(Path::new(&resumed.worktree).join("g.txt").exists());
    }

    #[cfg(windows)]
    const COPY_ENV: &str = "Copy-Item (Join-Path $env:AGIORGIOS_REPO '.env') .env";
    #[cfg(not(windows))]
    const COPY_ENV: &str = "cp \"$AGIORGIOS_REPO/.env\" .env";
    /// Valid in both PowerShell and sh.
    const FAIL: &str = "exit 3";

    #[test]
    fn resume_runs_the_preparation_command_with_the_main_repo_in_the_environment() {
        let repo = repo();
        fs::write(repo.path().join(".env"), "SECRET=1").unwrap();
        let root = TempDir::new().unwrap();
        git(repo.path(), &["branch", "feature/x"]);
        let mut req = resume_request(repo.path(), root.path(), "feature/x");
        req.prepare_command = COPY_ENV.into();

        let resumed = resume_session(&req).unwrap();

        assert!(matches!(resumed.prepare, PrepareOutcome::Ok { .. }));
        assert_eq!(
            fs::read_to_string(Path::new(&resumed.worktree).join(".env")).unwrap(),
            "SECRET=1"
        );
    }

    #[test]
    fn a_failing_preparation_command_is_reported_but_the_session_still_opens() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        git(repo.path(), &["branch", "feature/x"]);
        let mut req = resume_request(repo.path(), root.path(), "feature/x");
        req.prepare_command = FAIL.into();

        let resumed = resume_session(&req).unwrap();

        assert!(matches!(resumed.prepare, PrepareOutcome::Failed { .. }));
        assert!(Path::new(&resumed.worktree).join("a.txt").exists());
    }

    #[test]
    fn a_worktree_folder_deleted_by_hand_does_not_block_its_branch() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        let first = new_session(&request(repo.path(), root.path(), "feature/x")).unwrap();
        fs::remove_dir_all(&first.worktree).unwrap();

        let mut again = request(repo.path(), root.path(), "feature/x");
        again.source = BranchSource::Existing;
        assert!(new_session(&again).is_ok());
    }

    #[test]
    fn resume_also_forgets_stale_registrations() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        let first = new_session(&request(repo.path(), root.path(), "feature/x")).unwrap();
        fs::remove_dir_all(&first.worktree).unwrap();

        let resumed = resume_session(&resume_request(repo.path(), root.path(), "feature/x"));
        assert_eq!(resumed.unwrap().worktree, first.worktree);
    }

    #[test]
    fn a_remote_that_is_not_configured_is_refused() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        for bad in ["nowhere", "--upload-pack=x"] {
            let mut req = request(repo.path(), root.path(), "feature/x");
            req.source = BranchSource::Remote { remote: bad.into() };
            assert!(matches!(
                new_session(&req).unwrap_err(),
                FunnelError::InvalidName { .. }
            ));
        }
    }

    #[test]
    fn remotes_without_an_upstream_for_the_base_fail_the_pull_and_can_be_continued() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        git(
            repo.path(),
            &["remote", "add", "origin", "https://invalid.example/x.git"],
        );
        let mut req = request(repo.path(), root.path(), "feature/x");

        assert_eq!(
            new_session(&req).unwrap_err(),
            FunnelError::PullFailed {
                reason: "no upstream".into()
            }
        );
        req.continue_on_pull_failure = true;
        assert!(new_session(&req).is_ok());
    }

    #[test]
    fn cheap_refusals_come_before_the_pull() {
        let remote = with_origin();
        commit_file(remote.clone.path(), "local.txt");
        commit_file(remote.pusher.path(), "upstream.txt");
        git(remote.pusher.path(), &["push", "origin", "main"]);
        git(remote.clone.path(), &["branch", "taken"]);
        let root = TempDir::new().unwrap();

        // The pull would fail (diverged), yet the more specific refusal is reported.
        let err = new_session(&request(remote.clone.path(), root.path(), "taken")).unwrap_err();
        assert_eq!(err, FunnelError::BranchExists);
    }

    #[test]
    fn folder_names_follow_the_store_path_function_for_awkward_inputs() {
        let root = Path::new("root");
        let folder = |repo: &str, branch: &str| {
            session_path(root, "work", Path::new(repo), branch)
                .file_name()
                .unwrap()
                .to_string_lossy()
                .into_owned()
        };
        assert_eq!(folder("C:/code/my repo", "fix/a b"), "my-repo-fix-a-b");
        assert_eq!(folder("C:/code/api", "a//b"), "api-a-b");
        assert_eq!(folder("C:/code/api", ".hidden"), "api-hidden");
        assert_eq!(folder("C:/code/api", "-lead"), "api-lead");
        assert_eq!(folder("C:/code/api", "con"), "api-_con");
        assert_eq!(folder("C:/code/con", "x"), "_con-x");
        assert_eq!(folder("C:/code/nul", "com1"), "_nul-_com1");
        assert_eq!(folder("C:/code/api", ""), "api-_");
        assert_eq!(folder("", "x"), "_-x");
    }

    #[test]
    fn a_slash_branch_and_its_dashed_twin_are_the_same_folder_so_the_second_is_refused() {
        let repo = repo();
        let root = TempDir::new().unwrap();
        new_session(&request(repo.path(), root.path(), "feature/x")).unwrap();
        let err = new_session(&request(repo.path(), root.path(), "feature-x")).unwrap_err();
        assert!(matches!(err, FunnelError::PathExists { .. }));
    }
}
