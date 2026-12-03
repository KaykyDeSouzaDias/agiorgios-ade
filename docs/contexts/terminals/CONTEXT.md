# Terminals

Real PTY terminals inside an active Session: a shell (the git terminal), Claude, Codex. The center of
the product. Rendering is xterm.js; the PTY lives in Rust (`portable-pty`, ConPTY on Windows).

## Language

**Pane**:
One terminal inside a Session. Types: `shell` (git, user-controlled), `claude`, `codex`.

**Git terminal**:
The shell Pane every Session can have, started in the worktree. The user runs git here (including push). Agents' rule per Workspace may forbid agent pushes.

**Agent conversation**:
A Claude/Codex conversation referenced by the Session (id only). Reopened on resume.

## Rules

- Every Pane's cwd is the Session's worktree.
- Closing a Session's terminals precedes removing its folder.
- Memory budget is a first-milestone measurement (1, 5, 10 terminals); don't add features before it.
