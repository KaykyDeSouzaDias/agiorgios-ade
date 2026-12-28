//! Token usage from Claude Code transcripts (ADR 0019). Only the model, the message id, the time and
//! the token counts of each line are read; prompts, answers and tool output are never kept.

use crate::claude::{is_uuid, project_folder};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet, HashSet};
use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tokens {
    pub input: u64,
    pub output: u64,
    pub cache_read: u64,
    pub cache_write: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct ModelTokens {
    pub model: String,
    #[serde(flatten)]
    pub tokens: Tokens,
}

#[derive(Deserialize)]
struct Line {
    timestamp: Option<String>,
    message: Option<Message>,
}

#[derive(Deserialize)]
struct Message {
    id: Option<String>,
    model: Option<String>,
    usage: Option<Usage>,
}

#[derive(Deserialize)]
struct Usage {
    #[serde(default)]
    input_tokens: u64,
    #[serde(default)]
    output_tokens: u64,
    #[serde(default)]
    cache_read_input_tokens: u64,
    #[serde(default)]
    cache_creation_input_tokens: u64,
}

/// Unix milliseconds of a UTC time as the transcripts write it (`2026-12-24T10:00:00.000Z`), to the
/// second.
fn unix_ms(timestamp: &str) -> Option<i64> {
    let part = |from: usize, to: usize| timestamp.get(from..to)?.parse::<i64>().ok();
    let (year, month, day) = (part(0, 4)?, part(5, 7)?, part(8, 10)?);
    let (hour, minute, second) = (part(11, 13)?, part(14, 16)?, part(17, 19)?);
    // Days since 1970-01-01, counting years from March so the leap day is the last one.
    let y = if month <= 2 { year - 1 } else { year };
    let day_of_year = (153 * ((month + 9) % 12) + 2) / 5 + day - 1;
    let days = y * 365 + y / 4 - y / 100 + y / 400 + day_of_year - 719_468;
    Some((((days * 24 + hour) * 60 + minute) * 60 + second) * 1000)
}

fn modified_since(path: &Path, since_ms: i64) -> bool {
    let modified = path.metadata().and_then(|m| m.modified()).ok();
    modified
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .is_none_or(|age| age.as_millis() >= since_ms.max(0) as u128)
}

fn jsonl_files(dir: &Path) -> Vec<PathBuf> {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return Vec::new();
    };
    entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.extension().is_some_and(|ext| ext == "jsonl"))
        .collect()
}

/// The transcript of one conversation and of the subagents it started.
fn conversation_files(project: &Path, id: &str) -> Vec<PathBuf> {
    let main = project.join(format!("{id}.jsonl"));
    let mut files = jsonl_files(&project.join(id).join("subagents"));
    if main.is_file() {
        files.push(main);
    }
    files
}

/// The conversations Claude Code started in the folder `cwd`, whatever terminal they ran in.
fn folder_files(projects: &Path, cwd: &str) -> Vec<PathBuf> {
    let project = projects.join(project_folder(cwd));
    jsonl_files(&project)
        .iter()
        .filter_map(|path| path.file_stem()?.to_str())
        .filter(|id| is_uuid(id))
        .flat_map(|id| conversation_files(&project, id))
        .collect()
}

/// The conversations with these ids, in whichever folder they ran.
fn recorded_files(projects: &Path, ids: &[String]) -> Vec<PathBuf> {
    let Ok(entries) = std::fs::read_dir(projects) else {
        return Vec::new();
    };
    entries
        .flatten()
        .flat_map(|project| {
            let project = project.path();
            ids.iter()
                .filter(|id| is_uuid(id))
                .flat_map(move |id| conversation_files(&project, id))
        })
        .collect()
}

/// Where to look for one session's usage.
pub struct Search<'a> {
    pub cwd: &'a str,
    pub ids: &'a [String],
    /// Start of the period (Unix ms).
    pub since_ms: i64,
    /// A folder is reused when a branch gets a new session, so what ran in it before is not this one's.
    pub created_ms: i64,
}

#[derive(Default)]
struct Totals {
    by_model: BTreeMap<String, Tokens>,
}

impl Totals {
    /// Claude Code repeats a message's usage on several lines, and a resumed conversation copies
    /// them into a new file: each message id counts once.
    fn add_file(&mut self, path: &Path, since_ms: i64, seen: &mut HashSet<String>) {
        let Ok(file) = File::open(path) else {
            return;
        };
        for line in BufReader::new(file).lines().map_while(Result::ok) {
            if !line.contains("\"usage\"") {
                continue;
            }
            let Ok(line) = serde_json::from_str::<Line>(&line) else {
                continue;
            };
            let at = line.timestamp.as_deref().and_then(unix_ms);
            if at.is_none_or(|at| at < since_ms) {
                continue;
            }
            let Some(Message {
                id: Some(id),
                model: Some(model),
                usage: Some(usage),
            }) = line.message
            else {
                continue;
            };
            let spent = usage.input_tokens
                + usage.output_tokens
                + usage.cache_read_input_tokens
                + usage.cache_creation_input_tokens;
            if spent == 0 || !seen.insert(id) {
                continue;
            }
            let total = self.by_model.entry(model).or_default();
            total.input += usage.input_tokens;
            total.output += usage.output_tokens;
            total.cache_read += usage.cache_read_input_tokens;
            total.cache_write += usage.cache_creation_input_tokens;
        }
    }
}

/// Usage per model of one session. `seen` holds the message ids already counted.
pub fn usage(projects: &Path, search: &Search, seen: &mut HashSet<String>) -> Vec<ModelTokens> {
    let own_since = search.since_ms.max(search.created_ms);
    // Recorded ids first: a session made from a conversation keeps what was spent before it existed.
    let recorded: BTreeSet<_> = recorded_files(projects, search.ids).into_iter().collect();
    let folder: BTreeSet<_> = folder_files(projects, search.cwd)
        .into_iter()
        .filter(|path| !recorded.contains(path))
        .collect();
    let mut totals = Totals::default();
    for (files, since) in [(recorded, search.since_ms), (folder, own_since)] {
        for path in files.iter().filter(|p| modified_since(p, since)) {
            totals.add_file(path, since, seen);
        }
    }
    totals
        .by_model
        .into_iter()
        .map(|(model, tokens)| ModelTokens { model, tokens })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use tempfile::tempdir;

    const ID: &str = "11111111-2222-3333-4444-555555555555";
    const OTHER: &str = "66666666-7777-8888-9999-000000000000";

    fn line(message: &str, day: u8, output: u64) -> String {
        format!(
            r#"{{"type":"assistant","timestamp":"2026-12-{day:02}T10:00:00.000Z","message":{{"id":"{message}","model":"claude-x","usage":{{"input_tokens":1,"output_tokens":{output},"cache_read_input_tokens":100,"cache_creation_input_tokens":10}}}}}}"#
        )
    }

    fn write(path: PathBuf, lines: &[String]) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, lines.join("\n")).unwrap();
    }

    fn day(day: u8) -> i64 {
        unix_ms(&format!("2026-12-{day:02}T00:00:00.000Z")).unwrap()
    }

    fn output(projects: &Path, ids: &[String], since: i64, created: i64) -> u64 {
        let search = Search {
            cwd: r"C:\wt\repo",
            ids,
            since_ms: since,
            created_ms: created,
        };
        usage(projects, &search, &mut HashSet::new())
            .iter()
            .map(|m| m.tokens.output)
            .sum()
    }

    #[test]
    fn reads_utc_times() {
        assert_eq!(unix_ms("1970-01-01T00:00:00.000Z"), Some(0));
        assert_eq!(unix_ms("2026-12-24T10:00:00.000Z"), Some(1_798_106_400_000));
        assert_eq!(unix_ms("2024-02-29T00:00:00Z"), Some(1_709_164_800_000));
        assert_eq!(unix_ms("yesterday"), None);
    }

    #[test]
    fn counts_each_message_once_across_the_folder_and_its_subagents() {
        let projects = tempdir().unwrap();
        let project = projects.path().join("C--wt-repo");
        write(
            project.join(format!("{ID}.jsonl")),
            &[line("m1", 20, 5), line("m1", 20, 5), "not \"usage\"".into()],
        );
        write(
            project.join(ID).join("subagents").join("agent-a.jsonl"),
            &[line("m2", 20, 7)],
        );

        let search = Search {
            cwd: r"C:\wt\repo",
            ids: &[ID.to_string()],
            since_ms: 0,
            created_ms: 0,
        };
        let found = usage(projects.path(), &search, &mut HashSet::new());

        let tokens = Tokens {
            input: 2,
            output: 12,
            cache_read: 200,
            cache_write: 20,
        };
        assert_eq!(
            found,
            [ModelTokens {
                model: "claude-x".into(),
                tokens
            }]
        );
    }

    #[test]
    fn the_period_and_the_age_of_the_session_bound_what_counts() {
        let projects = tempdir().unwrap();
        let project = projects.path().join("C--wt-repo");
        write(
            project.join(format!("{ID}.jsonl")),
            &[line("m1", 10, 1), line("m2", 20, 2)],
        );
        // A conversation from another folder, recorded by the session.
        write(
            projects
                .path()
                .join("elsewhere")
                .join(format!("{OTHER}.jsonl")),
            &[line("m3", 16, 4)],
        );
        let ids = [OTHER.to_string()];

        assert_eq!(output(projects.path(), &ids, day(15), 0), 6);
        assert_eq!(output(projects.path(), &ids, 0, day(15)), 6);
        assert_eq!(output(projects.path(), &[], day(21), 0), 0);
    }
}
