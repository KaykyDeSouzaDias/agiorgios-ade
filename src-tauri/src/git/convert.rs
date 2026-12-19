//! Moves a Conversation's folder into a session (ADR 0017): a branch and a worktree for the whole
//! repository, with the folder's uncommitted and untracked changes carried over by git's stash.
//!
//! The base branch is never touched, except for the empty initial commit of a repository that has
//! none, and only when the caller says the user agreed to it.

use super::folder::repo_root;
use super::funnel::FunnelError;
use super::worktrees::{branch_list, check_branch_name, local_branch_exists};
use super::{GitError, ignored_paths, run_git, worktree_add_new};
use crate::store::paths::worktree_path;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// What the dialog shows before anything is changed.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ConvertPreview {
    /// The repository's top-level folder: a worktree is always the whole repository.
    pub repo: String,
    /// The conversation's folder inside the repository, `/`-separated; empty at the root.
    pub subdir: String,
    /// The branch the repository has checked out (empty on a detached HEAD).
    pub current: String,
    /// False in a repository with no commit: the base needs an initial commit first.
    pub has_commits: bool,
    pub branches: Vec<String>,
    /// Git-ignored files and folders. They stay in the original folder: git never carries them.
    pub ignored: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConvertRequest {
    /// The conversation's folder. The command sets it from the store, so the frontend never sends it.
    #[serde(default)]
    pub folder: PathBuf,
    /// The app's root folder (worktrees go under `<root>\wt`), set by the command like `folder`.
    #[serde(default)]
    pub root: PathBuf,
    /// The workspace's immutable slug (`Workspace.slug`), not its display name.
    pub workspace_slug: String,
    pub base: String,
    pub branch: String,
    /// The user agreed to an empty initial commit on the base, needed when the repository has none.
    #[serde(default)]
    pub create_initial_commit: bool,
}

/// What happened to the changes that were in the folder.
#[derive(Debug, Serialize, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum StashOutcome {
    /// The folder had no changes: there was nothing to move.
    Nothing,
    /// Applied in the worktree and dropped from the stash.
    Moved,
    /// Applying failed (a conflict, for example). The changes are still in the stash `name`.
    Kept { name: String, reason: String },
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ConvertResult {
    pub repo: String,
    pub worktree: String,
    pub subdir: String,
    pub stash: StashOutcome,
}

fn subdir_of(folder: &Path) -> Result<String, GitError> {
    let prefix = run_git(folder, &["rev-parse", "--show-prefix"])?;
    Ok(prefix.trim_end_matches('/').to_string())
}

fn has_commits(repo: &Path) -> bool {
    run_git(repo, &["rev-parse", "--verify", "-q", "HEAD"]).is_ok()
}

/// Read-only: the facts the dialog needs. Fails with `NotARepository` when the folder is not one.
pub fn preview(folder: &Path) -> Result<ConvertPreview, FunnelError> {
    let repo = repo_root(folder).ok_or(FunnelError::NotARepository)?;
    let list = branch_list(&repo)?;
    Ok(ConvertPreview {
        subdir: subdir_of(folder)?,
        current: list.current,
        has_commits: has_commits(&repo),
        branches: list.branches,
        ignored: ignored_paths(&repo)?,
        repo: repo.to_string_lossy().into_owned(),
    })
}

/// The empty tree's id depends on the repository's hash algorithm.
fn empty_tree(repo: &Path) -> Result<&'static str, GitError> {
    Ok(
        match run_git(repo, &["rev-parse", "--show-object-format"])?.as_str() {
            "sha256" => "6ef19b41225c5369f1c104d45d8d85efa9b057b53b14b4b9b939dd74decc5321",
            _ => "4b825dc642cb6eb9a060e54bf8d69288fbee4904",
        },
    )
}

/// An empty commit on the branch HEAD points at. Plumbing, not `git commit`: that would commit
/// whatever the user already staged, and the first commit must stay empty.
fn initial_commit(repo: &Path) -> Result<(), GitError> {
    let tree = empty_tree(repo)?;
    let commit = run_git(repo, &["commit-tree", tree, "-m", "chore: initial commit"])?;
    run_git(repo, &["update-ref", "HEAD", &commit]).map(|_| ())
}

fn check_free_path(path: &Path) -> Result<(), FunnelError> {
    if path.exists() {
        return Err(FunnelError::PathExists {
            path: path.to_string_lossy().into_owned(),
        });
    }
    Ok(())
}

/// Every refusal that must come before the repository is touched.
fn validate(repo: &Path, req: &ConvertRequest, committed: bool) -> Result<(), FunnelError> {
    for name in [&req.branch, &req.base] {
        if !check_branch_name(repo, name) {
            return Err(FunnelError::InvalidName { name: name.clone() });
        }
    }
    if local_branch_exists(repo, &req.branch) {
        return Err(FunnelError::BranchExists);
    }
    if committed {
        return if local_branch_exists(repo, &req.base) {
            Ok(())
        } else {
            Err(FunnelError::BaseNotFound)
        };
    }
    if !req.create_initial_commit {
        return Err(FunnelError::NeedsInitialCommit);
    }
    // Only the branch HEAD already points at can receive the first commit.
    if run_git(repo, &["branch", "--show-current"])? != req.base {
        return Err(FunnelError::BaseNotFound);
    }
    Ok(())
}

/// Finds our stash by its message: `(index, commit id)`. Other stashes (ours or the user's) may
/// come and go, so the index is looked up again whenever it is needed.
fn find_stash(repo: &Path, tag: &str) -> Result<Option<(usize, String)>, GitError> {
    let list = run_git(repo, &["stash", "list", "--format=%H%x09%gs"])?;
    Ok(list.lines().enumerate().find_map(|(index, line)| {
        let (sha, subject) = line.split_once('\t')?;
        subject.contains(tag).then(|| (index, sha.to_string()))
    }))
}

fn unique_tag(branch: &str) -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_nanos());
    format!("agiorgios-convert {branch} {nanos:x}")
}

/// Moves the folder's changes into the worktree through the shared stash. Apply first, drop only
/// after it worked: a failed apply leaves the changes safe in the stash.
fn move_changes(repo: &Path, worktree: &Path, branch: &str) -> Result<StashOutcome, GitError> {
    let tag = unique_tag(branch);
    run_git(repo, &["stash", "push", "--include-untracked", "-m", &tag])?;
    let Some((_, sha)) = find_stash(repo, &tag)? else {
        // Git said "no local changes to save" and made no stash.
        return Ok(StashOutcome::Nothing);
    };
    if let Err(error) = run_git(worktree, &["stash", "apply", &sha]) {
        return Ok(StashOutcome::Kept {
            name: tag,
            reason: error.0,
        });
    }
    // A stash that could not be dropped is only clutter: the changes are in the worktree.
    if let Ok(Some((index, _))) = find_stash(repo, &tag) {
        let _ = run_git(repo, &["stash", "drop", &format!("stash@{{{index}}}")]);
    }
    Ok(StashOutcome::Moved)
}

/// The worktree and branch were created a moment ago and nothing was moved into them yet.
fn undo_worktree(repo: &Path, worktree: &Path, branch: &str) {
    let path = worktree.to_string_lossy();
    let _ = run_git(repo, &["worktree", "remove", "--force", &path]);
    let _ = run_git(repo, &["branch", "-D", branch]);
}

pub fn convert(req: &ConvertRequest) -> Result<ConvertResult, FunnelError> {
    let repo = repo_root(&req.folder).ok_or(FunnelError::NotARepository)?;
    let committed = has_commits(&repo);
    validate(&repo, req, committed)?;
    let worktree = worktree_path(
        &req.root,
        &req.workspace_slug,
        &repo.to_string_lossy(),
        &req.branch,
    );
    check_free_path(&worktree)?;
    // Stale registrations (a folder deleted by hand) must not look like a branch in use.
    let _ = run_git(&repo, &["worktree", "prune"]);
    let subdir = subdir_of(&req.folder)?;
    if !committed {
        initial_commit(&repo)?;
    }
    worktree_add_new(&repo, &req.base, &req.branch, &worktree)?;
    let stash = match move_changes(&repo, &worktree, &req.branch) {
        Ok(outcome) => outcome,
        Err(error) => {
            undo_worktree(&repo, &worktree, &req.branch);
            return Err(error.into());
        }
    };
    Ok(ConvertResult {
        repo: repo.to_string_lossy().into_owned(),
        worktree: worktree.to_string_lossy().into_owned(),
        subdir,
        stash,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::testutil::{git, repo};
    use std::fs;
    use tempfile::TempDir;

    fn request(folder: &Path, app: &Path, branch: &str) -> ConvertRequest {
        ConvertRequest {
            folder: folder.to_path_buf(),
            root: app.to_path_buf(),
            workspace_slug: "work".into(),
            base: "main".into(),
            branch: branch.into(),
            create_initial_commit: false,
        }
    }

    /// A repository with no commit yet, on `main`, with an identity so it can be committed to.
    fn unborn() -> TempDir {
        let dir = TempDir::new().unwrap();
        git(dir.path(), &["init", "-b", "main"]);
        git(dir.path(), &["config", "user.email", "test@example.com"]);
        git(dir.path(), &["config", "user.name", "Test"]);
        git(dir.path(), &["config", "commit.gpgsign", "false"]);
        dir
    }

    fn stashes(repo: &Path) -> String {
        git(repo, &["stash", "list"])
    }

    #[test]
    fn a_plain_folder_cannot_be_converted() {
        let dir = TempDir::new().unwrap();
        let app = TempDir::new().unwrap();
        let req = request(dir.path(), app.path(), "feat/x");
        assert_eq!(convert(&req).unwrap_err(), FunnelError::NotARepository);
        assert_eq!(
            preview(dir.path()).unwrap_err(),
            FunnelError::NotARepository
        );
    }

    #[test]
    fn the_preview_lists_what_stays_behind() {
        let dir = repo();
        fs::write(dir.path().join(".env"), "SECRET=1").unwrap();
        let found = preview(dir.path()).unwrap();
        assert_eq!(found.current, "main");
        assert_eq!(found.branches, vec!["main"]);
        assert!(found.has_commits);
        assert_eq!(found.subdir, "");
        assert_eq!(found.ignored, vec![".env"]);
    }

    #[test]
    fn changes_move_into_the_worktree_and_the_base_stays_clean() {
        let dir = repo();
        let app = TempDir::new().unwrap();
        fs::write(dir.path().join("a.txt"), "edited").unwrap();
        fs::write(dir.path().join("new.txt"), "brand new").unwrap();
        fs::write(dir.path().join(".env"), "SECRET=1").unwrap();

        let done = convert(&request(dir.path(), app.path(), "feat/x")).unwrap();

        assert_eq!(done.stash, StashOutcome::Moved);
        assert_eq!(done.subdir, "");
        let worktree = Path::new(&done.worktree);
        assert_eq!(
            fs::read_to_string(worktree.join("a.txt")).unwrap(),
            "edited"
        );
        assert_eq!(
            fs::read_to_string(worktree.join("new.txt")).unwrap(),
            "brand new"
        );
        assert_eq!(git(worktree, &["branch", "--show-current"]), "feat/x");
        // The folder is back to the committed state, still on its branch, and nothing is stashed.
        assert_eq!(git(dir.path(), &["status", "--porcelain"]), "");
        assert_eq!(git(dir.path(), &["branch", "--show-current"]), "main");
        assert_eq!(stashes(dir.path()), "");
        // Git-ignored files are never carried: they stay in the original folder.
        assert!(dir.path().join(".env").exists());
        assert!(!worktree.join(".env").exists());
    }

    #[test]
    fn a_clean_repository_has_nothing_to_move() {
        let dir = repo();
        let app = TempDir::new().unwrap();
        let done = convert(&request(dir.path(), app.path(), "feat/x")).unwrap();
        assert_eq!(done.stash, StashOutcome::Nothing);
        assert!(Path::new(&done.worktree).join("a.txt").exists());
        assert_eq!(stashes(dir.path()), "");
    }

    #[test]
    fn the_whole_repository_moves_and_the_subfolder_is_reported() {
        let dir = repo();
        let app = TempDir::new().unwrap();
        fs::create_dir_all(dir.path().join("docs")).unwrap();
        fs::write(dir.path().join("docs/notes.md"), "notes").unwrap();
        fs::write(dir.path().join("a.txt"), "edited at the root").unwrap();

        let done = convert(&request(&dir.path().join("docs"), app.path(), "feat/x")).unwrap();

        assert_eq!(done.subdir, "docs");
        let worktree = Path::new(&done.worktree);
        assert!(worktree.join("docs/notes.md").exists());
        assert_eq!(
            fs::read_to_string(worktree.join("a.txt")).unwrap(),
            "edited at the root"
        );
    }

    #[test]
    fn a_repository_without_commits_needs_the_users_consent() {
        let dir = unborn();
        let app = TempDir::new().unwrap();
        fs::write(dir.path().join("work.txt"), "made in the conversation").unwrap();

        let refused = convert(&request(dir.path(), app.path(), "feat/x")).unwrap_err();

        assert_eq!(refused, FunnelError::NeedsInitialCommit);
        // Nothing was created and nothing was committed.
        assert!(!local_branch_exists(dir.path(), "feat/x"));
        assert!(!has_commits(dir.path()));
        assert!(!app.path().join("wt").exists());
    }

    #[test]
    fn with_consent_the_first_commit_is_empty_and_the_work_moves_on() {
        let dir = unborn();
        let app = TempDir::new().unwrap();
        fs::write(dir.path().join("work.txt"), "made in the conversation").unwrap();
        // Staged by the user: the initial commit must not swallow it.
        git(dir.path(), &["add", "work.txt"]);
        let mut req = request(dir.path(), app.path(), "feat/x");
        req.create_initial_commit = true;

        let done = convert(&req).unwrap();

        assert_eq!(done.stash, StashOutcome::Moved);
        assert_eq!(git(dir.path(), &["rev-list", "--count", "main"]), "1");
        assert_eq!(git(dir.path(), &["ls-tree", "-r", "main"]), "");
        let worktree = Path::new(&done.worktree);
        assert_eq!(
            fs::read_to_string(worktree.join("work.txt")).unwrap(),
            "made in the conversation"
        );
        assert!(!dir.path().join("work.txt").exists());
    }

    #[test]
    fn the_initial_commit_goes_only_on_the_branch_the_repository_is_on() {
        let dir = unborn();
        let app = TempDir::new().unwrap();
        let mut req = request(dir.path(), app.path(), "feat/x");
        req.create_initial_commit = true;
        req.base = "develop".into();
        assert_eq!(convert(&req).unwrap_err(), FunnelError::BaseNotFound);
        assert!(!has_commits(dir.path()));
    }

    #[test]
    fn a_failed_apply_keeps_the_changes_in_the_stash() {
        let dir = repo();
        let app = TempDir::new().unwrap();
        // `other` rewrote the line the folder is editing, so the changes cannot apply on top of it.
        git(dir.path(), &["switch", "-c", "other"]);
        fs::write(dir.path().join("a.txt"), "other's version").unwrap();
        git(dir.path(), &["commit", "-am", "other"]);
        git(dir.path(), &["switch", "main"]);
        fs::write(dir.path().join("a.txt"), "my edit").unwrap();
        let mut req = request(dir.path(), app.path(), "feat/x");
        req.base = "other".into();

        let done = convert(&req).unwrap();

        let StashOutcome::Kept { name, .. } = &done.stash else {
            panic!("expected the stash to be kept, got {:?}", done.stash);
        };
        assert!(stashes(dir.path()).contains(name.as_str()));
    }

    #[test]
    fn refusals_leave_the_repository_alone() {
        let dir = repo();
        let app = TempDir::new().unwrap();
        git(dir.path(), &["branch", "taken"]);
        fs::write(dir.path().join("a.txt"), "edited").unwrap();

        let taken = request(dir.path(), app.path(), "taken");
        assert_eq!(convert(&taken).unwrap_err(), FunnelError::BranchExists);
        let bad = request(dir.path(), app.path(), "bad name");
        assert!(matches!(
            convert(&bad).unwrap_err(),
            FunnelError::InvalidName { .. }
        ));
        let mut no_base = request(dir.path(), app.path(), "feat/x");
        no_base.base = "nope".into();
        assert_eq!(convert(&no_base).unwrap_err(), FunnelError::BaseNotFound);

        assert_eq!(git(dir.path(), &["status", "--porcelain"]), "M a.txt");
        assert_eq!(stashes(dir.path()), "");
        assert!(!app.path().join("wt").exists());
    }

    #[test]
    fn a_folder_already_in_the_way_is_refused() {
        let dir = repo();
        let app = TempDir::new().unwrap();
        let first = convert(&request(dir.path(), app.path(), "feat/x")).unwrap();
        git(dir.path(), &["worktree", "remove", &first.worktree]);
        git(dir.path(), &["branch", "-D", "feat/x"]);
        fs::create_dir_all(&first.worktree).unwrap();
        let again = convert(&request(dir.path(), app.path(), "feat/x")).unwrap_err();
        assert!(matches!(again, FunnelError::PathExists { .. }));
    }
}
