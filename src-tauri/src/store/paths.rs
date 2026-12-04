//! Pure path and naming helpers. Windows rules are the default case.

use std::path::{Path, PathBuf};

const FORBIDDEN: &str = "<>:\"/\\|?*";
const RESERVED: [&str; 4] = ["CON", "PRN", "AUX", "NUL"];

fn is_reserved(name: &str) -> bool {
    let stem = name.split('.').next().unwrap_or("").to_ascii_uppercase();
    let numbered = |prefix: &str| {
        stem.strip_prefix(prefix)
            .is_some_and(|n| n.len() == 1 && matches!(n.as_bytes()[0], b'1'..=b'9'))
    };
    RESERVED.contains(&stem.as_str()) || numbered("COM") || numbered("LPT")
}

/// Turns arbitrary text (a branch like `feature/x`) into one safe Windows folder-name component.
pub fn sanitize_component(text: &str) -> String {
    let mut out = String::new();
    for c in text.chars() {
        let bad = c.is_control() || c.is_whitespace() || FORBIDDEN.contains(c);
        if !bad {
            out.push(c);
        } else if !out.ends_with('-') {
            out.push('-');
        }
    }
    let trimmed = out.trim_matches(|c| c == '.' || c == '-').to_string();
    if trimmed.is_empty() {
        "_".to_string()
    } else if is_reserved(&trimmed) {
        format!("_{trimmed}")
    } else {
        trimmed
    }
}

/// Last component of a repo path, accepting both `/` and `\` separators.
pub fn repo_name(repo_path: &str) -> String {
    let last = repo_path
        .split(['/', '\\'])
        .rfind(|part| !part.is_empty())
        .unwrap_or("");
    sanitize_component(last)
}

/// `<root>\wt\<workspace-slug>\<repo>-<branch>`: same session, same folder, always.
pub fn worktree_path(root: &Path, slug: &str, repo_path: &str, branch: &str) -> PathBuf {
    root.join("wt").join(sanitize_component(slug)).join(format!(
        "{}-{}",
        repo_name(repo_path),
        sanitize_component(branch)
    ))
}

/// Key for "same repo": separators, trailing slash and case do not matter on Windows.
pub fn repo_key(repo_path: &str) -> String {
    repo_path
        .replace('\\', "/")
        .trim_end_matches('/')
        .to_lowercase()
}

/// Key for "same branch" as far as the worktree folder is concerned: `a/b` and `a-b` collide.
pub fn branch_key(branch: &str) -> String {
    sanitize_component(branch).to_lowercase()
}

/// Folder-safe, lowercase workspace slug that does not collide (case-insensitively) with `taken`.
pub fn unique_slug(name: &str, taken: &[String]) -> String {
    let base = sanitize_component(name).to_lowercase();
    let is_taken = |s: &str| taken.iter().any(|t| t.eq_ignore_ascii_case(s));
    if !is_taken(&base) {
        return base;
    }
    (2..)
        .map(|n| format!("{base}-{n}"))
        .find(|s| !is_taken(s))
        .unwrap_or(base)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitizes_slashes_and_forbidden_characters() {
        assert_eq!(
            sanitize_component("feature/rate-limit"),
            "feature-rate-limit"
        );
        assert_eq!(sanitize_component("a:b*c?d"), "a-b-c-d");
        assert_eq!(sanitize_component("  fix  bug.. "), "fix-bug");
        assert_eq!(sanitize_component("///"), "_");
    }

    #[test]
    fn avoids_windows_reserved_names() {
        assert_eq!(sanitize_component("con"), "_con");
        assert_eq!(sanitize_component("NUL.txt"), "_NUL.txt");
        assert_eq!(sanitize_component("com3"), "_com3");
        assert_eq!(sanitize_component("com10"), "com10");
    }

    #[test]
    fn repo_name_handles_both_separators_and_trailing_slash() {
        assert_eq!(repo_name("C:\\code\\api\\"), "api");
        assert_eq!(repo_name("/home/me/api"), "api");
        assert_eq!(repo_name(""), "_");
    }

    #[test]
    fn worktree_path_is_deterministic_and_nested_under_wt() {
        let root = Path::new("root");
        let a = worktree_path(root, "work", "C:\\code\\api", "feature/rate-limit");
        let b = worktree_path(root, "work", "C:/code/api/", "feature/rate-limit");
        assert_eq!(a, b);
        assert_eq!(
            a,
            Path::new("root")
                .join("wt")
                .join("work")
                .join("api-feature-rate-limit")
        );
    }

    #[test]
    fn keys_ignore_case_and_separator_style() {
        assert_eq!(repo_key("C:\\Code\\Api\\"), repo_key("c:/code/api"));
        assert_eq!(branch_key("feat/x"), branch_key("Feat-X"));
    }

    #[test]
    fn slugs_stay_unique() {
        let taken = vec!["work".to_string(), "work-2".to_string()];
        assert_eq!(unique_slug("Work", &taken), "work-3");
        assert_eq!(unique_slug("Personal", &taken), "personal");
    }
}
