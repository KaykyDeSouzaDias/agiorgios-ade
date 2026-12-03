# Diff Panel

A read-only panel beside the terminals showing what changed in the Session's worktree, so the user
doesn't need to open an editor to see what an agent did. Hideable.

## Language

**Diff panel**:
Side panel with the file list (M/A, +/−) and a unified diff of the selected file. Uncommitted changes only (`git status` + `git diff`).

**Read-only**:
The panel never edits, stages or commits. "Open in VS Code" is a hand-off, not an editor.

## Rules

- Updates live while the agent edits (no manual refresh needed).
- Hiding the panel gives the space back to the terminals and remembers the choice.
- Out of MVP: branch-vs-base diff, commit-by-commit diff, an in-app code viewer (CodeMirror 6, on demand).
