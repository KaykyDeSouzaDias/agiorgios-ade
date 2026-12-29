//! Read-only questions about a branch's history. Nothing is fetched or changed.

use super::{GitError, run_git};
use std::path::Path;

/// Hashes of the commits `branch` has on top of `base` (and of `origin/<base>`, so merging the
/// updated base back does not count other people's work), made at or after `since_secs`. Merge
/// commits and the `wip:` commits of Save session are left out.
pub fn own_commits_since(
    repo: &Path,
    branch: &str,
    base: &str,
    since_secs: i64,
) -> Result<Vec<String>, GitError> {
    let range = format!("refs/heads/{branch}");
    let max_age = format!("--max-age={since_secs}");
    let mut args = vec!["log", "--no-merges", "--format=%H%x09%s", &max_age, &range];
    let local = format!("refs/heads/{base}");
    let remote = format!("refs/remotes/origin/{base}");
    let bases: Vec<String> = [local, remote]
        .into_iter()
        .filter(|r| run_git(repo, &["rev-parse", "--verify", "--quiet", r]).is_ok())
        .map(|r| format!("^{r}"))
        .collect();
    args.extend(bases.iter().map(String::as_str));
    args.push("--");
    Ok(run_git(repo, &args)?
        .lines()
        .filter_map(|line| line.split_once('\t'))
        .filter(|(_, subject)| !subject.starts_with("wip: "))
        .map(|(hash, _)| hash.to_string())
        .collect())
}

#[cfg(test)]
mod tests {
    use super::super::testutil::*;
    use super::*;

    #[test]
    fn counts_the_branch_commits_without_the_base_ones_and_the_wip_ones() {
        let repo = repo();
        let dir = repo.path();
        git(dir, &["checkout", "-b", "feature/x"]);
        commit_file(dir, "mine.txt");
        commit_file(dir, "wip: rate limit");
        git(dir, &["checkout", "main"]);
        commit_file(dir, "theirs.txt");

        let commits = own_commits_since(dir, "feature/x", "main", 0).unwrap();

        assert_eq!(commits, [git(dir, &["rev-parse", "feature/x~1"])]);
    }

    #[test]
    fn leaves_out_older_commits_and_fails_on_an_unknown_branch() {
        let repo = repo();
        git(repo.path(), &["checkout", "-b", "feature/x"]);
        commit_file(repo.path(), "mine.txt");

        let future = own_commits_since(repo.path(), "feature/x", "main", i64::from(i32::MAX));

        assert!(future.unwrap().is_empty());
        assert!(own_commits_since(repo.path(), "nope", "main", 0).is_err());
    }
}
