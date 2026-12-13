# Roadmap

The MVP is intentionally small and usable by its maintainer first
([ADR 0004](docs/adr/0004-mvp-scope-no-cards.md)). Dates are not promised.

## Milestone 0 — Skeleton and risks (current)

- [x] Tauri + React + TypeScript + Tailwind + Zustand skeleton, local quality gates
- [x] One real terminal (ConPTY) and tested git worktree primitives
- [ ] Measure memory with 1, 5 and 10 real terminals
- [ ] Confirm `claude --resume` finds the conversation when a worktree returns at the same path

## Milestone 1 — The MVP

- [ ] Workspaces and repo presets
- [ ] New session: pull the base, create the branch, open the worktree
- [ ] Persistent sessions: save (WIP commit + remove folder) and resume
- [ ] Multiple terminals per session (shell, Claude, Codex)
- [ ] Read-only diff panel
- [ ] Cleanup list
- [x] Windows installer (NSIS, unsigned; see docs/releasing.md)

## Post-MVP (not now)

Cards and kanban, Jira, hours and release reports, branch-vs-base and per-commit diffs, deleting
branches after merges, GitHub API integration, an in-app code viewer, a per-repo preparation script
(copy `.env`, install dependencies), macOS and Linux builds.

Ideas are welcome as issues labeled `post-mvp`.
