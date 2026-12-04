//! Field validation shared by the create and update operations.

use super::error::StoreError;
use super::model::{ConversationRef, Preset};
use std::collections::HashSet;

/// Trims and rejects empty text.
pub fn required(field: &str, value: &str) -> Result<String, StoreError> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(StoreError::invalid(field, "must not be empty"));
    }
    Ok(trimmed.to_string())
}

/// A git branch name that is also safe as a folder name: no leading `-`, `..`, whitespace,
/// control characters or any of `~^:?*[\`, and no trailing `/`, `.` or `.lock`.
pub fn branch(field: &str, value: &str) -> Result<String, StoreError> {
    let name = required(field, value)?;
    let bad_char = |c: char| c.is_control() || c.is_whitespace() || "~^:?*[\\".contains(c);
    let bad = name.starts_with('-')
        || name.contains("..")
        || name.contains("@{")
        || name.ends_with(['/', '.'])
        || name.ends_with(".lock")
        || name.chars().any(bad_char);
    if bad {
        return Err(StoreError::invalid(field, "not a valid branch name"));
    }
    Ok(name)
}

pub fn presets(presets: Vec<Preset>) -> Result<Vec<Preset>, StoreError> {
    let mut seen = HashSet::new();
    let mut out = Vec::with_capacity(presets.len());
    for preset in presets {
        let name = required("presets.name", &preset.name)?;
        let path = required("presets.path", &preset.path)?;
        if !seen.insert(name.to_lowercase()) {
            return Err(StoreError::invalid("presets.name", "duplicate preset name"));
        }
        let command = preset.preparation_command.filter(|c| !c.trim().is_empty());
        out.push(Preset {
            name,
            path,
            preparation_command: command,
        });
    }
    Ok(out)
}

pub fn conversations(refs: &[ConversationRef]) -> Result<(), StoreError> {
    let mut panes = HashSet::new();
    for r in refs {
        required("conversations.id", &r.id)?;
        required("conversations.paneId", &r.pane_id)?;
        if !panes.insert(r.pane_id.as_str()) {
            return Err(StoreError::invalid(
                "conversations.paneId",
                "a pane holds one conversation",
            ));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::model::ConversationKind;

    fn preset(name: &str, path: &str) -> Preset {
        Preset {
            name: name.into(),
            path: path.into(),
            preparation_command: Some("  ".into()),
        }
    }

    #[test]
    fn required_trims_and_rejects_blank() {
        assert_eq!(required("name", "  x ").unwrap(), "x");
        assert!(required("name", "   ").is_err());
    }

    #[test]
    fn branch_names_follow_git_rules() {
        for ok in ["main", "feature/rate-limit", "fix_1.2", "release/v1.0"] {
            assert_eq!(branch("branch", ok).unwrap(), ok);
        }
        for bad in [
            "-rf", "a..b", "a b", "a\tb", "a~1", "a^", "a:b", "a?", "a*", "a[0]", r"a\b", "x/",
            "x.", "x.lock", "a@{1}", "  ",
        ] {
            assert!(branch("branch", bad).is_err(), "{bad:?} should be rejected");
        }
    }

    #[test]
    fn presets_reject_duplicates_and_drop_blank_commands() {
        let ok = presets(vec![preset("api", "C:\\api")]).unwrap();
        assert_eq!(ok[0].preparation_command, None);
        assert!(presets(vec![preset("api", "a"), preset("API", "b")]).is_err());
        assert!(presets(vec![preset("api", " ")]).is_err());
    }

    #[test]
    fn conversations_need_ids_and_unique_panes() {
        let r = |pane: &str, id: &str| ConversationRef {
            pane_id: pane.into(),
            id: id.into(),
            kind: ConversationKind::Claude,
        };
        assert!(conversations(&[r("p1", "c1"), r("p2", "c2")]).is_ok());
        assert!(conversations(&[r("p1", "c1"), r("p1", "c2")]).is_err());
        assert!(conversations(&[r("p1", "")]).is_err());
    }
}
