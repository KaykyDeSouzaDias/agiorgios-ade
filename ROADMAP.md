# Roadmap

The MVP was intentionally small and usable by its maintainer first
([ADR 0004](docs/adr/0004-mvp-scope-no-cards.md)), and it has shipped in `0.1.0`. Dates are not promised.

## Shipped

| Area         | What exists today                                                        |
| ------------ | ------------------------------------------------------------------------ |
| Sessions     | New, save and resume on disposable git worktrees, with WIP commits       |
| Terminals    | Real PTYs, Claude Code with `--resume`, git shell, docking, saved layout |
| Review       | Live read-only diff, "Open in VS Code"                                   |
| Workspaces   | Repository presets, agent rule, preparation command                      |
| Housekeeping | Folder cleanup, mosaic of all terminals, memory in the status bar        |
| Distribution | Windows installer (NSIS, unsigned), opt-in signed updater                |
| Language     | English UI, with pt-BR as a full translation                             |
| Engineering  | 11 local quality gates, tests against real git repositories              |

## Next, in suggested order

Effort: **S** days, **M** a week or two, **L** several weeks, **XL** a project of its own. The order follows
dependencies first, then effort, then value.

| #   | Item                                 | Effort | Notes                                                                                                                                                                                                |
| --- | ------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | More languages and a language picker | S      | `en.ts` defines the keys and `pt-BR.ts` is typed on them, so a language is one file. Needs a setting, and the Windows installer languages.                                                           |
| 2   | Codex integration                    | M      | Spawn `codex`, find its conversation after the first message and resume it, as done for Claude Code. The session model already has a `codex` conversation kind.                                      |
| 3   | Job status for sessions              | M      | A visual signal that an agent finished, is working or needs you. Prefer the agents' own hooks (Claude Code hooks, Codex `notify`) over guessing from terminal output. Foundation for 4, 7 and 8.     |
| 4   | Insights for sessions and workspaces | M      | Time in agents, finished sessions, parallel peaks, commits. The dashboard cards exist and say "coming soon"; the data comes from the signals of 3.                                                   |
| 5   | Custom agents                        | M      | A registry of agent definitions (command, arguments, how to resume) instead of two hardcoded ones. Needed before orchestration can pick workers.                                                     |
| 6   | macOS and Linux builds               | M/L    | `portable-pty` already covers both. The work is a CI build matrix, path and shell differences, and macOS signing and notarization (which costs money). Can run in parallel with the items around it. |
| 7   | Kanban board with agents on cards    | L      | Reverses ADR 0004, so it starts with a new ADR. A card links to a session, and a card can start an agent. Needs 3 (status) and 5 (which agent).                                                      |
| 8   | Orchestration of agents in the app   | XL     | A lead agent splits work and runs workers in their own worktrees, each reporting status and diff. Needs 3, 5 and 7. Highest risk: scope, cost control and what an agent may do without asking.       |
| 9   | Whiteboard for planning              | L      | Independent of the rest, so it can move earlier if it matters more. Check the license of any canvas library against [ADR 0005](docs/adr/0005-clean-room-no-agpl-code.md) first.                      |

## Also on the list

- Windows code signing (removes the SmartScreen warning).
- Notifications when a session finishes (a part of item 3 if it stays small).
- Pull request and CI status per session, through the local `gh` CLI.
- Session notes (the field exists in the model and is not shown yet).
- A command palette and keyboard shortcuts.
- WSL terminals.
- A `CHANGELOG.md` generated from Conventional Commits.

## Post-MVP, not scheduled

Jira, hours and release reports, branch-vs-base and per-commit diffs, deleting branches after merges,
GitHub API integration, an in-app code viewer, a per-repo preparation script editor.

Ideas are welcome as issues labeled `post-mvp`.
