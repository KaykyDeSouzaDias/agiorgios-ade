//! The deterministic worktree path: the same session always gets the same folder.

use std::path::{Path, PathBuf};

/// Makes one path segment safe on Windows and Unix: separators and Windows-reserved characters
/// (`\ / : * ? " < > |`) and control characters become `-`; trailing dots and spaces are dropped
/// because Windows silently strips them. A branch such as `feature/x` becomes `feature-x`.
pub fn sanitize_segment(segment: &str) -> String {
    let cleaned: String = segment
        .chars()
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '-',
            c if c.is_control() => '-',
            c => c,
        })
        .collect();
    cleaned.trim_end_matches(['.', ' ']).to_string()
}

/// `<root>\wt\<workspace>\<repo>-<branch>`, every segment sanitized (see [`sanitize_segment`]).
/// `repo` is the repo folder name. Two branches that differ only by `/` vs `-` collide on purpose:
/// creating the second one fails with a "path exists" error instead of overwriting anything.
pub fn worktree_path(root: &Path, workspace: &str, repo: &str, branch: &str) -> PathBuf {
    root.join("wt")
        .join(sanitize_segment(workspace))
        .join(format!(
            "{}-{}",
            sanitize_segment(repo),
            sanitize_segment(branch)
        ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replaces_slashes_in_branch_names() {
        let path = worktree_path(Path::new("root"), "work", "api", "feature/rate-limit");
        assert_eq!(
            path,
            Path::new("root")
                .join("wt")
                .join("work")
                .join("api-feature-rate-limit")
        );
    }

    #[test]
    fn replaces_windows_reserved_characters_and_trailing_dots() {
        assert_eq!(sanitize_segment("a:b*c?d\"e<f>g|h\\i"), "a-b-c-d-e-f-g-h-i");
        assert_eq!(sanitize_segment("name. "), "name");
    }

    #[test]
    fn keeps_spaces_inside_a_segment() {
        let path = worktree_path(Path::new("C:/My Root"), "my work", "my repo", "fix/a b");
        assert!(path.ends_with(Path::new("wt").join("my work").join("my repo-fix-a b")));
    }
}
