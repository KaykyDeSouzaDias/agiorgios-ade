//! Helpers shared by the tests of the funnel: real temporary repos, never mocks.

use super::run_git;
use std::fs;
use std::path::Path;
use tempfile::TempDir;

pub fn git(dir: &Path, args: &[&str]) -> String {
    run_git(dir, args).unwrap_or_else(|e| panic!("git {args:?} failed: {e}"))
}

fn identify(dir: &Path) {
    git(dir, &["config", "user.email", "test@example.com"]);
    git(dir, &["config", "user.name", "Test"]);
    git(dir, &["config", "commit.gpgsign", "false"]);
}

pub fn commit_file(dir: &Path, name: &str) {
    fs::write(dir.join(name), name).unwrap();
    git(dir, &["add", "-A"]);
    git(dir, &["commit", "-m", name]);
}

/// A repo on `main` with one commit; `.env` and `node_modules/` are ignored.
pub fn repo_at(dir: &Path) {
    fs::create_dir_all(dir).unwrap();
    git(dir, &["init", "-b", "main"]);
    identify(dir);
    fs::write(dir.join(".gitignore"), ".env\nnode_modules/\n").unwrap();
    commit_file(dir, "a.txt");
}

pub fn repo() -> TempDir {
    let dir = TempDir::new().unwrap();
    repo_at(dir.path());
    dir
}

/// A bare "origin", a `clone` of it (tracking `main`, the repo under test) and a second `pusher`
/// clone used to move origin forward.
pub struct Remote {
    pub _bare: TempDir,
    pub clone: TempDir,
    pub pusher: TempDir,
}

pub fn with_origin() -> Remote {
    let seed = repo();
    let bare = TempDir::new().unwrap();
    git(bare.path(), &["clone", "--bare", &path(seed.path()), "."]);
    let clone = clone_of(&bare);
    let pusher = clone_of(&bare);
    Remote {
        _bare: bare,
        clone,
        pusher,
    }
}

fn clone_of(bare: &TempDir) -> TempDir {
    let dir = TempDir::new().unwrap();
    git(dir.path(), &["clone", &path(bare.path()), "."]);
    identify(dir.path());
    dir
}

pub fn path(p: &Path) -> String {
    p.to_string_lossy().into_owned()
}
