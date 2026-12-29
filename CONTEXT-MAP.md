# Context Map

## Contexts

- [Workspaces](./docs/contexts/workspaces/CONTEXT.md) — separate work / personal / freelance areas, each with its own repos and rules
- [Sessions](./docs/contexts/sessions/CONTEXT.md) — the persistent unit of work: a branch, its agent conversations and notes; save/resume and the cleanup list
- [Git & Worktrees](./docs/contexts/git-worktrees/CONTEXT.md) — the funnel: base branch → new branch → disposable worktree, WIP commit on save
- [Terminals](./docs/contexts/terminals/CONTEXT.md) — real PTY terminals (shell, Claude, Codex) inside a session
- [Conversations](./docs/contexts/conversations/CONTEXT.md) — work in a plain folder outside workspaces and without git, with a path to a Session when the folder becomes a repo
- [Diff Panel](./docs/contexts/diff-panel/CONTEXT.md) — read-only view of uncommitted changes beside the terminals
- [Insights](./docs/contexts/insights/CONTEXT.md) — local numbers about a workspace's sessions: finished, commits, tokens, disk

## Relationships

- **Workspaces → Sessions**: every Session belongs to exactly one Workspace; a Workspace owns its list of Repo presets.
- **Sessions → Git & Worktrees**: a Session points at one branch of one repo; it _has_ a Worktree only while it is active. The Worktree path is deterministic, so the same Session always gets the same folder back.
- **Sessions → Terminals**: an active Session owns its Terminals; a saved Session owns none, only references to the agent conversations.
- **Git & Worktrees → Diff Panel**: the Diff Panel reads `git status`/`git diff` of the Session's Worktree and never writes.
- **Conversations → Sessions**: a Conversation belongs to no Workspace; when its folder becomes a repository it can be moved into a Session (changes carried to a new worktree).
- **Sessions ↔ Cleanup**: the cleanup list is a bulk "Save session" over active Sessions; it uses the exact same action as the single button.

## Out of MVP (post-MVP, do not build yet)

Cards/kanban, Jira, hours, release reports, branch-vs-base and commit-by-commit diffs, branch deletion after merges, GitHub API integration. See [ADR 0004](./docs/adr/0004-mvp-scope-no-cards.md).
