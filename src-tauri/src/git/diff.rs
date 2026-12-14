//! Read-only view of what changed in a worktree, for the Diff Panel.
//! Nothing here writes, stages or commits: only `git status`, `git diff` and `git ls-files` run,
//! with `--no-optional-locks` so even the index is left alone.

use serde::Serialize;
use std::collections::HashMap;
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use std::io::{BufRead, BufReader, Read};
use std::path::{Component, Path};
use std::process::{Command, Stdio};
use std::time::UNIX_EPOCH;

/// Diffs larger than this are cut at a line boundary and flagged `truncated`.
pub const MAX_DIFF_BYTES: usize = 1024 * 1024;
/// Untracked files are only counted up to this many bytes (the count is a lower bound beyond it).
const MAX_COUNT_BYTES: u64 = 16 * 1024 * 1024;
/// `CREATE_NO_WINDOW`: polling git must not flash a console window on Windows.
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;
/// How many leading bytes are inspected to decide a file is binary (same heuristic as git).
const BINARY_SNIFF_BYTES: usize = 8000;
const NEWLINE: u8 = 10;

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", content = "message", rename_all = "camelCase")]
pub enum DiffError {
    NotARepo(String),
    InvalidPath(String),
    Git(String),
}

impl std::fmt::Display for DiffError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            DiffError::NotARepo(m) | DiffError::InvalidPath(m) | DiffError::Git(m) => {
                f.write_str(m)
            }
        }
    }
}

impl std::error::Error for DiffError {}

#[derive(Debug, Serialize, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum FileStatus {
    Modified,
    Added,
    Deleted,
    Renamed,
    Untracked,
    Conflicted,
}

#[derive(Debug, Serialize, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ChangedFile {
    pub path: String,
    pub old_path: Option<String>,
    pub status: FileStatus,
    pub additions: u32,
    pub deletions: u32,
    pub binary: bool,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FileDiff {
    pub path: String,
    pub diff: String,
    pub binary: bool,
    pub truncated: bool,
}

/// Runs `git --no-optional-locks --literal-pathspecs <args>` in `dir`; returns raw stdout bytes.
/// `--literal-pathspecs` makes `[id].tsx`, `*.rs` or `:(exclude)x` plain file names, not patterns.
/// Exit codes listed in `ok_codes` count as success (`git diff --no-index` exits 1 when files differ).
/// At most `limit + 1` bytes of stdout are read: past that the child is killed and the (longer
/// than `limit`) prefix returned, so a huge diff is never buffered whole.
fn git_run(
    dir: &Path,
    args: &[&str],
    ok_codes: &[i32],
    limit: usize,
) -> Result<Vec<u8>, DiffError> {
    if !dir.is_dir() {
        return Err(DiffError::NotARepo(format!(
            "not a directory: {}",
            dir.display()
        )));
    }
    let mut command = Command::new("git");
    command
        .args([
            "-c",
            "core.longpaths=true",
            "--no-optional-locks",
            "--literal-pathspecs",
        ])
        .args(args)
        .current_dir(dir)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let mut child = command
        .spawn()
        .map_err(|e| DiffError::Git(format!("could not run git: {e}")))?;
    let stderr_pipe = child.stderr.take();
    let stderr_reader = std::thread::spawn(move || {
        let mut text = String::new();
        if let Some(mut pipe) = stderr_pipe {
            let mut bytes = Vec::new();
            let _ = pipe.read_to_end(&mut bytes);
            text = String::from_utf8_lossy(&bytes).trim().to_string();
        }
        text
    });
    let mut out = Vec::new();
    if let Some(stdout) = child.stdout.take() {
        let cap = u64::try_from(limit).unwrap_or(u64::MAX).saturating_add(1);
        let _ = stdout.take(cap).read_to_end(&mut out);
    }
    let cut_short = out.len() > limit;
    if cut_short {
        let _ = child.kill();
    }
    let status = child
        .wait()
        .map_err(|e| DiffError::Git(format!("could not wait for git: {e}")))?;
    let stderr = stderr_reader.join().unwrap_or_default();
    let code = status.code().unwrap_or(-1);
    if cut_short || code == 0 || ok_codes.contains(&code) {
        Ok(out)
    } else if stderr.contains("not a git repository") {
        Err(DiffError::NotARepo(stderr))
    } else {
        Err(DiffError::Git(stderr))
    }
}

fn git_raw(dir: &Path, args: &[&str], ok_codes: &[i32]) -> Result<Vec<u8>, DiffError> {
    git_run(dir, args, ok_codes, usize::MAX)
}

/// One record of `git status --porcelain=v2 -z`.
#[derive(Debug, PartialEq, Eq)]
struct StatusEntry {
    path: String,
    old_path: Option<String>,
    status: FileStatus,
}

fn classify(xy: &str) -> FileStatus {
    if xy.contains('D') {
        FileStatus::Deleted
    } else if xy.contains('R') || xy.contains('C') {
        FileStatus::Renamed
    } else if xy.starts_with('A') {
        FileStatus::Added
    } else {
        FileStatus::Modified
    }
}

/// Parses `status --porcelain=v2 -z`. Paths are raw (never quoted) because of `-z`, so spaces,
/// unicode and CR/LF inside names survive. A rename record is followed by its original path.
fn parse_status(raw: &[u8]) -> Vec<StatusEntry> {
    let text = String::from_utf8_lossy(raw);
    let mut parts = text.split('\0');
    let mut entries = Vec::new();
    while let Some(record) = parts.next() {
        let entry = match record.split_at_checked(2) {
            Some(("1 ", rest)) => Some(ordinary(rest, 7)),
            Some(("2 ", rest)) => {
                let mut e = ordinary(rest, 8);
                e.old_path = parts.next().map(str::to_owned);
                Some(e)
            }
            Some(("u ", rest)) => Some(StatusEntry {
                status: FileStatus::Conflicted,
                ..ordinary(rest, 9)
            }),
            Some(("? ", rest)) => Some(StatusEntry {
                path: rest.to_owned(),
                old_path: None,
                status: FileStatus::Untracked,
            }),
            _ => None,
        };
        entries.extend(entry);
    }
    entries
}

/// `rest` is the record without its type tag: `XY` plus `skip` more space-separated fields, then the path.
fn ordinary(rest: &str, skip: usize) -> StatusEntry {
    let xy = rest.split(' ').next().unwrap_or("");
    let path = rest.splitn(skip + 1, ' ').nth(skip).unwrap_or("");
    StatusEntry {
        path: path.to_owned(),
        old_path: None,
        status: classify(xy),
    }
}

/// Line counts from `git diff --numstat -z`: `(additions, deletions)`; `None` marks a binary file.
/// Renames are keyed by their new path.
fn parse_numstat(raw: &[u8]) -> HashMap<String, Option<(u32, u32)>> {
    let text = String::from_utf8_lossy(raw);
    let mut parts = text.split('\0');
    let mut stats = HashMap::new();
    while let Some(record) = parts.next() {
        let mut fields = record.splitn(3, '\t');
        let (Some(add), Some(del), Some(path)) = (fields.next(), fields.next(), fields.next())
        else {
            continue;
        };
        let path = if path.is_empty() {
            parts.next(); // old path
            parts.next().unwrap_or("")
        } else {
            path
        };
        let counts = add.parse().ok().zip(del.parse().ok());
        stats.insert(path.to_owned(), counts);
    }
    stats
}

/// Whether the repo has a commit; otherwise diffs are taken against the empty tree.
fn base_rev(worktree: &Path) -> Result<String, DiffError> {
    let head = git_raw(worktree, &["rev-parse", "--verify", "-q", "HEAD"], &[1])?;
    if !head.is_empty() {
        return Ok("HEAD".to_owned());
    }
    // The empty tree's id depends on the repo's hash algorithm (SHA-1 or SHA-256): ask git.
    let tree = git_raw(worktree, &["hash-object", "-t", "tree", "--stdin"], &[])?;
    Ok(String::from_utf8_lossy(&tree).trim().to_owned())
}

fn status_raw(worktree: &Path) -> Result<Vec<u8>, DiffError> {
    git_raw(
        worktree,
        &["status", "--porcelain=v2", "-z", "--untracked-files=all"],
        &[],
    )
}

/// Additions/deletions of an untracked file, or `None` when it looks binary. Streams the file in
/// chunks, skips symlinks and stops after `MAX_COUNT_BYTES`.
fn count_untracked(path: &Path) -> Option<(u32, u32)> {
    if !std::fs::symlink_metadata(path).ok()?.is_file() {
        return Some((0, 0));
    }
    let mut reader = BufReader::new(std::fs::File::open(path).ok()?).take(MAX_COUNT_BYTES);
    let mut lines: u64 = 0;
    let mut seen: usize = 0;
    let mut last = NEWLINE;
    loop {
        let chunk = reader.fill_buf().ok()?;
        if chunk.is_empty() {
            break;
        }
        let sniff = BINARY_SNIFF_BYTES.saturating_sub(seen).min(chunk.len());
        if chunk[..sniff].contains(&0) {
            return None;
        }
        lines += chunk.iter().filter(|b| **b == NEWLINE).count() as u64;
        last = chunk[chunk.len() - 1];
        seen += chunk.len();
        let n = chunk.len();
        reader.consume(n);
    }
    lines += u64::from(last != NEWLINE);
    Some((u32::try_from(lines).unwrap_or(u32::MAX), 0))
}

/// Every uncommitted change in the worktree (staged and unstaged, against `HEAD`), with line counts.
pub fn changed_files(worktree: &Path) -> Result<Vec<ChangedFile>, DiffError> {
    let entries = parse_status(&status_raw(worktree)?);
    if entries.is_empty() {
        return Ok(Vec::new());
    }
    let base = base_rev(worktree)?;
    let numstat = git_raw(worktree, &["diff", "--numstat", "-z", "-M", &base], &[])?;
    let stats = parse_numstat(&numstat);
    Ok(entries
        .into_iter()
        .map(|e| {
            let counts = if e.status == FileStatus::Untracked {
                count_untracked(&worktree.join(&e.path))
            } else {
                stats.get(&e.path).copied().unwrap_or(Some((0, 0)))
            };
            ChangedFile {
                binary: counts.is_none(),
                additions: counts.map_or(0, |c| c.0),
                deletions: counts.map_or(0, |c| c.1),
                path: e.path,
                old_path: e.old_path,
                status: e.status,
            }
        })
        .collect())
}

/// Cheap change detector for polling: a hash of the status output plus size and mtime of every
/// listed file, so editing an already-modified file still changes it. Equal strings mean "nothing
/// to refetch". Only meaningful within one app run.
pub fn fingerprint(worktree: &Path) -> Result<String, DiffError> {
    let raw = status_raw(worktree)?;
    let mut hasher = DefaultHasher::new();
    raw.hash(&mut hasher);
    for entry in parse_status(&raw) {
        let meta = std::fs::metadata(worktree.join(&entry.path)).ok();
        let stamp = meta.map(|m| {
            let nanos = m
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map_or(0, |d| d.as_nanos());
            (m.len(), nanos)
        });
        stamp.hash(&mut hasher);
    }
    Ok(format!("{:016x}", hasher.finish()))
}

/// Rejects anything that could point outside the worktree.
fn validate_relative(path: &str) -> Result<(), DiffError> {
    let p = Path::new(path);
    let escapes = p
        .components()
        .any(|c| !matches!(c, Component::Normal(_) | Component::CurDir));
    if path.is_empty() || p.has_root() || escapes {
        return Err(DiffError::InvalidPath(format!(
            "path must be relative to the worktree: {path}"
        )));
    }
    Ok(())
}

fn is_tracked(worktree: &Path, path: &str) -> Result<bool, DiffError> {
    let out = git_raw(worktree, &["ls-files", "-z", "--", path], &[])?;
    Ok(!out.is_empty())
}

/// Cuts `bytes` to at most `MAX_DIFF_BYTES`, at a line boundary. Returns the text and whether it was cut.
fn cap(bytes: &[u8]) -> (String, bool) {
    if bytes.len() <= MAX_DIFF_BYTES {
        return (String::from_utf8_lossy(bytes).into_owned(), false);
    }
    let window = &bytes[..MAX_DIFF_BYTES];
    let end = window
        .iter()
        .rposition(|b| *b == b'\n')
        .map_or(window.len(), |i| i + 1);
    (String::from_utf8_lossy(&window[..end]).into_owned(), true)
}

/// Unified diff of one file against `HEAD`. Untracked files render as all-added. Pass `old_path`
/// for a rename so git can pair the two sides.
pub fn file_diff(
    worktree: &Path,
    path: &str,
    old_path: Option<&str>,
) -> Result<FileDiff, DiffError> {
    validate_relative(path)?;
    if let Some(old) = old_path {
        validate_relative(old)?;
    }
    let tracked = is_tracked(worktree, path)?;
    let base = base_rev(worktree)?;
    let mut args = vec!["diff", "--no-color", "--no-ext-diff", "--no-textconv", "-M"];
    let raw = if tracked {
        args.push(&base);
        args.extend(["--", path]);
        args.extend(old_path);
        git_run(worktree, &args, &[], MAX_DIFF_BYTES)?
    } else {
        // `--no-index` exits 1 both for "files differ" and "no such file": rule out the latter.
        if std::fs::symlink_metadata(worktree.join(path)).is_err() {
            return Err(DiffError::InvalidPath(format!("no such file: {path}")));
        }
        // No-index diff against nothing: git renders the new file, and detects binaries, itself.
        // `/dev/null` is understood by Git for Windows too (it maps it to NUL).
        args.extend(["--no-index", "--", "/dev/null", path]);
        git_run(worktree, &args, &[1], MAX_DIFF_BYTES)?
    };
    let (diff, truncated) = cap(&raw);
    let binary = diff.contains("\nBinary files ") || diff.starts_with("Binary files ");
    Ok(FileDiff {
        path: path.to_owned(),
        diff,
        binary,
        truncated,
    })
}

#[cfg(test)]
#[path = "diff_tests.rs"]
mod tests;
