use super::*;
use crate::git::run_git;
use std::fs;
use tempfile::TempDir;

fn init(dir: &Path) {
    run_git(dir, &["init", "-b", "main"]).unwrap();
    run_git(dir, &["config", "user.email", "test@example.com"]).unwrap();
    run_git(dir, &["config", "user.name", "Test"]).unwrap();
    run_git(dir, &["config", "commit.gpgsign", "false"]).unwrap();
    run_git(dir, &["config", "core.autocrlf", "false"]).unwrap();
}

fn commit_all(dir: &Path) {
    run_git(dir, &["add", "-A"]).unwrap();
    run_git(dir, &["commit", "-m", "c"]).unwrap();
}

/// A repo with `a.txt` (3 lines), `gone.txt`, `old name.txt` and `ünï.txt` committed.
fn repo() -> TempDir {
    let dir = TempDir::new().unwrap();
    init(dir.path());
    fs::write(dir.path().join("a.txt"), "one\ntwo\nthree\n").unwrap();
    fs::write(dir.path().join("gone.txt"), "x\n").unwrap();
    fs::write(dir.path().join("old name.txt"), "keep\nme\nhere\nplease\n").unwrap();
    fs::write(dir.path().join("ünï.txt"), "u\n").unwrap();
    commit_all(dir.path());
    dir
}

fn find<'a>(files: &'a [ChangedFile], path: &str) -> &'a ChangedFile {
    files
        .iter()
        .find(|f| f.path == path)
        .unwrap_or_else(|| panic!("{path} not listed in {files:?}"))
}

#[test]
fn a_clean_repo_has_no_changes() {
    let repo = repo();
    assert!(changed_files(repo.path()).unwrap().is_empty());
}

#[test]
fn lists_modified_deleted_and_untracked_files_with_counts() {
    let repo = repo();
    let p = repo.path();
    fs::write(p.join("a.txt"), "one\nTWO\nthree\nfour\n").unwrap();
    fs::remove_file(p.join("gone.txt")).unwrap();
    fs::write(p.join("new.txt"), "n1\nn2").unwrap();

    let files = changed_files(p).unwrap();

    let a = find(&files, "a.txt");
    assert_eq!(
        (a.status, a.additions, a.deletions),
        (FileStatus::Modified, 2, 1)
    );
    let gone = find(&files, "gone.txt");
    assert_eq!(
        (gone.status, gone.additions, gone.deletions),
        (FileStatus::Deleted, 0, 1)
    );
    let new = find(&files, "new.txt");
    assert_eq!(
        (new.status, new.additions, new.deletions),
        (FileStatus::Untracked, 2, 0)
    );
}

#[test]
fn a_staged_new_file_is_added() {
    let repo = repo();
    fs::write(repo.path().join("n.txt"), "1\n2\n").unwrap();
    run_git(repo.path(), &["add", "n.txt"]).unwrap();

    let files = changed_files(repo.path()).unwrap();

    let n = find(&files, "n.txt");
    assert_eq!((n.status, n.additions), (FileStatus::Added, 2));
}

#[test]
fn a_staged_rename_keeps_its_old_path_and_spaces() {
    let repo = repo();
    run_git(repo.path(), &["mv", "old name.txt", "new name.txt"]).unwrap();

    let files = changed_files(repo.path()).unwrap();

    let r = find(&files, "new name.txt");
    assert_eq!(r.status, FileStatus::Renamed);
    assert_eq!(r.old_path.as_deref(), Some("old name.txt"));
    assert_eq!((r.additions, r.deletions), (0, 0));
}

#[test]
fn unicode_and_spaced_names_come_back_verbatim() {
    let repo = repo();
    fs::write(repo.path().join("ünï.txt"), "u\nv\n").unwrap();
    fs::write(repo.path().join("with space ✓.txt"), "z\n").unwrap();

    let files = changed_files(repo.path()).unwrap();

    assert_eq!(find(&files, "ünï.txt").additions, 1);
    assert_eq!(
        find(&files, "with space ✓.txt").status,
        FileStatus::Untracked
    );
}

#[test]
fn crlf_files_are_counted_per_line() {
    let repo = repo();
    fs::write(repo.path().join("a.txt"), "one\r\ntwo\r\nthree\r\nfour\r\n").unwrap();
    fs::write(repo.path().join("crlf.txt"), "a\r\nb\r\n").unwrap();

    let files = changed_files(repo.path()).unwrap();

    assert_eq!(find(&files, "crlf.txt").additions, 2);
    // Every line differs (CRLF vs LF) from the committed version.
    assert_eq!(find(&files, "a.txt").additions, 4);
}

#[test]
fn binary_files_are_flagged_tracked_and_untracked() {
    let repo = repo();
    let p = repo.path();
    fs::write(p.join("img.bin"), [0u8, 1, 2, 3]).unwrap();
    commit_all(p);
    fs::write(p.join("img.bin"), [0u8, 9, 9, 9, 9]).unwrap();
    fs::write(p.join("new.bin"), [0u8, 1]).unwrap();

    let files = changed_files(p).unwrap();

    assert!(find(&files, "img.bin").binary);
    assert!(find(&files, "new.bin").binary);
    assert_eq!(find(&files, "img.bin").additions, 0);
}

#[test]
fn a_repo_without_commits_lists_untracked_and_staged_files() {
    let dir = TempDir::new().unwrap();
    init(dir.path());
    assert!(changed_files(dir.path()).unwrap().is_empty());
    fs::write(dir.path().join("s.txt"), "1\n2\n3\n").unwrap();
    fs::write(dir.path().join("u.txt"), "1\n").unwrap();
    run_git(dir.path(), &["add", "s.txt"]).unwrap();

    let files = changed_files(dir.path()).unwrap();

    let s = find(&files, "s.txt");
    assert_eq!((s.status, s.additions), (FileStatus::Added, 3));
    assert_eq!(find(&files, "u.txt").status, FileStatus::Untracked);
    assert!(
        file_diff(dir.path(), "s.txt", None)
            .unwrap()
            .diff
            .contains("+3")
    );
}

#[test]
fn a_folder_that_is_not_a_repo_is_a_typed_error() {
    let dir = TempDir::new().unwrap();
    assert!(matches!(
        changed_files(dir.path()),
        Err(DiffError::NotARepo(_))
    ));
    assert!(matches!(
        fingerprint(dir.path()),
        Err(DiffError::NotARepo(_))
    ));
    let missing = dir.path().join("nope");
    assert!(matches!(
        changed_files(&missing),
        Err(DiffError::NotARepo(_))
    ));
}

#[test]
fn errors_serialize_with_a_kind_the_frontend_can_switch_on() {
    let json = serde_json::to_string(&DiffError::NotARepo("x".into())).unwrap();
    assert_eq!(json, r#"{"kind":"notARepo","message":"x"}"#);
    let file = ChangedFile {
        path: "p".into(),
        old_path: None,
        status: FileStatus::Untracked,
        additions: 1,
        deletions: 0,
        binary: false,
    };
    let json = serde_json::to_string(&file).unwrap();
    assert!(json.contains(r#""oldPath":null"#) && json.contains(r#""status":"untracked""#));
}

#[test]
fn file_diff_of_a_modified_file_is_a_unified_diff() {
    let repo = repo();
    fs::write(repo.path().join("a.txt"), "one\nTWO\nthree\n").unwrap();

    let d = file_diff(repo.path(), "a.txt", None).unwrap();

    assert!(d.diff.contains("@@ -1,3 +1,3 @@"));
    assert!(d.diff.contains("-two\n+TWO\n"));
    assert!(!d.binary && !d.truncated);
}

#[test]
fn file_diff_of_an_untracked_file_is_all_added() {
    let repo = repo();
    fs::write(repo.path().join("my new.txt"), "x\ny\n").unwrap();

    let d = file_diff(repo.path(), "my new.txt", None).unwrap();

    assert!(d.diff.contains("new file mode"));
    assert!(d.diff.contains("@@ -0,0 +1,2 @@"));
    assert!(d.diff.contains("+x\n+y\n"));
}

#[test]
fn file_diff_of_a_deleted_file_is_all_removed() {
    let repo = repo();
    fs::remove_file(repo.path().join("gone.txt")).unwrap();

    let d = file_diff(repo.path(), "gone.txt", None).unwrap();

    assert!(d.diff.contains("-x\n"));
}

#[test]
fn file_diff_pairs_a_rename_when_given_the_old_path() {
    let repo = repo();
    run_git(repo.path(), &["mv", "old name.txt", "new name.txt"]).unwrap();
    fs::write(
        repo.path().join("new name.txt"),
        "keep\nme\nhere\nplease!\n",
    )
    .unwrap();

    let d = file_diff(repo.path(), "new name.txt", Some("old name.txt")).unwrap();

    assert!(d.diff.contains("rename from old name.txt"));
    assert!(d.diff.contains("-please\n+please!"));
}

#[test]
fn file_diff_flags_binary_files() {
    let repo = repo();
    fs::write(repo.path().join("new.bin"), [0u8, 1, 2]).unwrap();

    let d = file_diff(repo.path(), "new.bin", None).unwrap();

    assert!(d.binary);
}

#[test]
fn file_diff_is_capped_at_a_line_boundary() {
    let repo = repo();
    let big = "0123456789abcdef\n".repeat(MAX_DIFF_BYTES / 16);
    fs::write(repo.path().join("big.txt"), big).unwrap();

    let d = file_diff(repo.path(), "big.txt", None).unwrap();

    assert!(d.truncated);
    assert!(d.diff.len() <= MAX_DIFF_BYTES);
    assert!(d.diff.ends_with('\n'));
}

#[test]
fn file_diff_refuses_paths_outside_the_worktree() {
    let repo = repo();
    for bad in [
        "../x",
        "/etc/passwd",
        "C:\\Windows\\win.ini",
        "",
        "a/../../b",
    ] {
        assert!(
            matches!(
                file_diff(repo.path(), bad, None),
                Err(DiffError::InvalidPath(_))
            ),
            "{bad}"
        );
    }
}

#[test]
fn fingerprint_changes_only_when_the_worktree_changes() {
    let repo = repo();
    let p = repo.path();
    let clean = fingerprint(p).unwrap();
    assert_eq!(clean, fingerprint(p).unwrap());

    fs::write(p.join("a.txt"), "changed\n").unwrap();
    let first = fingerprint(p).unwrap();
    assert_ne!(first, clean);
    assert_eq!(first, fingerprint(p).unwrap());

    // Same status letters, different content (and size): still a change.
    fs::write(p.join("a.txt"), "changed again\n").unwrap();
    assert_ne!(first, fingerprint(p).unwrap());

    fs::write(p.join("a.txt"), "one\ntwo\nthree\n").unwrap();
    // Content is back to HEAD, so status is clean again, but the fingerprint is not required to
    // equal the first clean one; it only has to differ from the previous state.
    assert_ne!(first, fingerprint(p).unwrap());
}

#[test]
fn reading_never_stages_or_commits() {
    let repo = repo();
    let p = repo.path();
    fs::write(p.join("a.txt"), "z\n").unwrap();
    fs::write(p.join("u.txt"), "u\n").unwrap();
    let before = run_git(p, &["status", "--porcelain"]).unwrap();
    let head = run_git(p, &["rev-parse", "HEAD"]).unwrap();
    let index_before = fs::read(p.join(".git/index")).unwrap();

    changed_files(p).unwrap();
    file_diff(p, "a.txt", None).unwrap();
    file_diff(p, "u.txt", None).unwrap();
    fingerprint(p).unwrap();

    assert_eq!(run_git(p, &["status", "--porcelain"]).unwrap(), before);
    assert_eq!(run_git(p, &["rev-parse", "HEAD"]).unwrap(), head);
    assert_eq!(fs::read(p.join(".git/index")).unwrap(), index_before);
    assert!(!p.join(".git/index.lock").exists());
}

#[test]
fn file_names_that_look_like_pathspecs_are_taken_literally() {
    let repo = repo();
    let p = repo.path();
    fs::write(p.join("[id].txt"), "bracket\n").unwrap();
    fs::write(p.join("i.txt"), "plain\n").unwrap();
    commit_all(p);
    fs::write(p.join("i.txt"), "plain changed\n").unwrap();
    fs::write(p.join("[id].txt"), "bracket changed\n").unwrap();

    let d = file_diff(p, "[id].txt", None).unwrap();

    assert!(d.diff.contains("+bracket changed"));
    assert!(!d.diff.contains("plain"));
    // Glob and exclude magic must not match anything: these are not files.
    assert!(file_diff(p, "*.txt", None).is_err());
    assert!(file_diff(p, ":(exclude)a.txt", None).is_err());
}

#[test]
fn a_huge_untracked_file_is_counted_in_chunks() {
    let repo = repo();
    let lines = 200_000;
    fs::write(repo.path().join("huge.txt"), "line\n".repeat(lines)).unwrap();

    let files = changed_files(repo.path()).unwrap();

    assert_eq!(find(&files, "huge.txt").additions, lines as u32);
}

#[test]
fn a_huge_diff_is_cut_without_hanging() {
    let repo = repo();
    let big = "x".repeat(40) + "\n";
    fs::write(repo.path().join("big.txt"), big.repeat(200_000)).unwrap();

    let d = file_diff(repo.path(), "big.txt", None).unwrap();

    assert!(d.truncated);
    assert!(d.diff.len() <= MAX_DIFF_BYTES);
}

#[test]
fn classifies_combined_index_and_worktree_states() {
    assert_eq!(classify("MD"), FileStatus::Deleted);
    assert_eq!(classify("AD"), FileStatus::Deleted);
    assert_eq!(classify("AM"), FileStatus::Added);
    assert_eq!(classify(".M"), FileStatus::Modified);
    assert_eq!(classify("R."), FileStatus::Renamed);
}

#[test]
fn parses_porcelain_v2_records() {
    let raw = b"1 .M N... 100644 100644 100644 aaa bbb dir/a b.txt\0\
2 R. N... 100644 100644 100644 aaa bbb R100 new.txt\0old.txt\0\
u UU N... 1 2 3 4 aaa bbb ccc c.txt\0? u n.txt\0";
    let e = parse_status(raw);
    assert_eq!(e.len(), 4);
    assert_eq!(
        (e[0].path.as_str(), e[0].status),
        ("dir/a b.txt", FileStatus::Modified)
    );
    assert_eq!(e[1].old_path.as_deref(), Some("old.txt"));
    assert_eq!(e[2].status, FileStatus::Conflicted);
    assert_eq!(
        (e[3].path.as_str(), e[3].status),
        ("u n.txt", FileStatus::Untracked)
    );
}

#[test]
fn parses_numstat_including_renames_and_binaries() {
    let raw = b"3\t1\ta b.txt\0-\t-\tbin\0\x30\t0\t\0old\0new\0";
    let s = parse_numstat(raw);
    assert_eq!(s["a b.txt"], Some((3, 1)));
    assert_eq!(s["bin"], None);
    assert_eq!(s["new"], Some((0, 0)));
}

#[test]
fn a_sha256_repo_without_commits_diffs_against_its_own_empty_tree() {
    let dir = TempDir::new().unwrap();
    run_git(
        dir.path(),
        &["init", "-b", "main", "--object-format=sha256"],
    )
    .unwrap();
    fs::write(dir.path().join("s.txt"), "1\n2\n").unwrap();
    run_git(dir.path(), &["add", "s.txt"]).unwrap();

    let files = changed_files(dir.path()).unwrap();

    assert_eq!(find(&files, "s.txt").additions, 2);
    assert!(
        file_diff(dir.path(), "s.txt", None)
            .unwrap()
            .diff
            .contains("+2")
    );
}
