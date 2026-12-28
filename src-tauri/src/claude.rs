//! Does a Claude Code conversation exist on disk yet? Claude writes its transcript only after the
//! first message, so an id the app chose with `--session-id` may have nothing to `--resume`.
//! Only the file's existence is checked; nothing is read.

use std::path::{Path, PathBuf};

/// A conversation id is a UUID. Anything else could point outside the projects folder.
pub(crate) fn is_uuid(id: &str) -> bool {
    id.len() == 36
        && id.chars().all(|c| c == '-' || c.is_ascii_hexdigit())
        && id.matches('-').count() == 4
}

/// Claude Code's config folder: `CLAUDE_CONFIG_DIR`, or `.claude` in the user's home.
pub(crate) fn config_dir() -> Option<PathBuf> {
    if let Some(dir) = std::env::var_os("CLAUDE_CONFIG_DIR") {
        return Some(PathBuf::from(dir));
    }
    let home = std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" })?;
    Some(PathBuf::from(home).join(".claude"))
}

/// Whether any project folder under `projects` holds `<id>.jsonl`.
fn transcript_exists(projects: &Path, id: &str) -> bool {
    let Ok(entries) = std::fs::read_dir(projects) else {
        return false;
    };
    let file = format!("{id}.jsonl");
    entries
        .flatten()
        .any(|project| project.path().join(&file).is_file())
}

/// Claude Code names a project's folder after its path, every non-alphanumeric character a `-`.
pub(crate) fn project_folder(cwd: &str) -> String {
    cwd.chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect()
}

/// Ids of the transcripts in `project` created at or after `since_ms` (Unix ms), oldest first.
fn transcripts_since(project: &Path, since_ms: u128) -> Vec<String> {
    let Ok(entries) = std::fs::read_dir(project) else {
        return Vec::new();
    };
    let mut found: Vec<(u128, String)> = entries
        .flatten()
        .filter_map(|entry| {
            let path = entry.path();
            let id = path.file_stem()?.to_str()?.to_string();
            if path.extension()? != "jsonl" || !is_uuid(&id) {
                return None;
            }
            let meta = entry.metadata().ok()?;
            let born = meta.created().or_else(|_| meta.modified()).ok()?;
            let ms = born.duration_since(std::time::UNIX_EPOCH).ok()?.as_millis();
            (ms >= since_ms).then_some((ms, id))
        })
        .collect();
    found.sort();
    found.into_iter().map(|(_, id)| id).collect()
}

/// Conversations Claude Code started in `cwd` since `since_ms`, oldest first. Only file names are read.
pub fn conversations_since(cwd: &str, since_ms: u128) -> Vec<String> {
    config_dir()
        .map(|dir| transcripts_since(&dir.join("projects").join(project_folder(cwd)), since_ms))
        .unwrap_or_default()
}

pub fn conversation_exists(id: &str) -> bool {
    is_uuid(id) && config_dir().is_some_and(|dir| transcript_exists(&dir.join("projects"), id))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use tempfile::tempdir;

    const ID: &str = "476d2fc3-483d-458e-b57a-0a2af3225b25";

    #[test]
    fn finds_a_transcript_in_any_project_folder() {
        let dir = tempdir().unwrap();
        fs::create_dir_all(dir.path().join("C--code-api")).unwrap();
        fs::create_dir_all(dir.path().join("C--code-web")).unwrap();
        assert!(!transcript_exists(dir.path(), ID));
        fs::write(
            dir.path().join("C--code-web").join(format!("{ID}.jsonl")),
            "{}",
        )
        .unwrap();
        assert!(transcript_exists(dir.path(), ID));
    }

    #[test]
    fn project_folders_replace_every_non_alphanumeric_character() {
        assert_eq!(
            project_folder("C:\\Users\\me\\wt\\my.repo-feat_x"),
            "C--Users-me-wt-my-repo-feat-x"
        );
    }

    #[test]
    fn lists_only_transcripts_born_since_the_given_time_oldest_first() {
        let dir = tempdir().unwrap();
        let old = "11111111-1111-4111-8111-111111111111";
        let a = "22222222-2222-4222-8222-222222222222";
        let b = "33333333-3333-4333-8333-333333333333";
        fs::write(dir.path().join(format!("{old}.jsonl")), "{}").unwrap();
        std::thread::sleep(std::time::Duration::from_millis(30));
        let since = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_millis();
        std::thread::sleep(std::time::Duration::from_millis(30));
        fs::write(dir.path().join(format!("{a}.jsonl")), "{}").unwrap();
        std::thread::sleep(std::time::Duration::from_millis(30));
        fs::write(dir.path().join(format!("{b}.jsonl")), "{}").unwrap();
        fs::write(dir.path().join("notes.txt"), "x").unwrap();
        fs::write(dir.path().join("not-a-uuid.jsonl"), "{}").unwrap();
        assert_eq!(transcripts_since(dir.path(), since), vec![a, b]);
        assert!(transcripts_since(Path::new("nowhere-at-all"), 0).is_empty());
    }

    #[test]
    fn a_missing_projects_folder_means_no_conversation() {
        assert!(!transcript_exists(Path::new("does-not-exist-anywhere"), ID));
    }

    #[test]
    fn only_uuids_are_looked_up() {
        assert!(is_uuid(ID));
        assert!(!is_uuid("..\\..\\secret"));
        assert!(!is_uuid("476d2fc3-483d-458e-b57a-0a2af3225b2"));
        assert!(!is_uuid(&"z".repeat(36)));
        assert!(!conversation_exists("../x"));
    }
}
