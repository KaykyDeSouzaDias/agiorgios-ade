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

Effort: **Small** days, **Medium** a week or two, **Large** several weeks, **Extra large** a project of its own.
The order follows the maintainer's priorities, then dependencies: job status comes first because insights,
the kanban board and orchestration build on its signals.

| #   | Item                                 | Effort       | Notes                                                                                                                                                                                            |
| --- | ------------------------------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Job status for sessions              | Medium       | A visual signal that an agent finished, is working or needs you. Prefer the agents' own hooks (Claude Code hooks, Codex `notify`) over guessing from terminal output. Foundation for 2, 6 and 7. |
| 2   | Insights for sessions and workspaces | Medium       | Time in agents, finished sessions, parallel peaks, commits. The dashboard cards exist and say "coming soon"; the data comes from the signals of 1.                                               |
| 3   | Custom agents                        | Medium       | A registry of agent definitions (command, arguments, how to resume) instead of two hardcoded ones. Needed before orchestration can pick workers.                                                 |
| 4   | More languages and a language picker | Small        | `en.ts` defines the keys and `pt-BR.ts` is typed on them, so a language is one file. Needs a setting, and the Windows installer languages.                                                       |
| 5   | Codex integration                    | Medium       | Spawn `codex`, find its conversation after the first message and resume it, as done for Claude Code. The session model already has a `codex` conversation kind.                                  |
| 6   | Kanban board with agents on cards    | Large        | Reverses ADR 0004, so it starts with a new ADR. A card links to a session, and a card can start an agent. Needs 1 (status) and 3 (which agent).                                                  |
| 7   | Orchestration of agents in the app   | Extra large  | A lead agent splits work and runs workers in their own worktrees, each reporting status and diff. Needs 1, 3 and 6. Highest risk: scope, cost control and what an agent may do without asking.   |
| 8   | Whiteboard for planning              | Large        | Independent of the rest, so it can move earlier if it matters more. Check the license of any canvas library against [ADR 0005](docs/adr/0005-clean-room-no-agpl-code.md) first.                  |
| 9   | macOS and Linux builds               | Medium/Large | `portable-pty` already covers both. The work is a CI build matrix, path and shell differences, and macOS signing and notarization (which costs money). Last by choice.                           |

## Also on the list

- Windows code signing (removes the SmartScreen warning).
- Notifications when a session finishes (a part of item 1 if it stays small).
- Pull request and CI status per session, through the local `gh` CLI.
- Session notes (the field exists in the model and is not shown yet).
- A command palette and keyboard shortcuts.
- WSL terminals.
- A `CHANGELOG.md` generated from Conventional Commits.

## Post-MVP, not scheduled

Jira, hours and release reports, branch-vs-base and per-commit diffs, deleting branches after merges,
GitHub API integration, an in-app code viewer, a per-repo preparation script editor.

Ideas are welcome as issues labeled `post-mvp`.
