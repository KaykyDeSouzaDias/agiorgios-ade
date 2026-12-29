# Roadmap

The MVP was intentionally small and usable by its maintainer first
([ADR 0004](docs/adr/0004-mvp-scope-no-cards.md)), and it shipped in `0.1.0`; job status and
insights followed in `0.1.1`. Dates are not promised.

## Shipped

| Area         | What exists today                                                           |
| ------------ | --------------------------------------------------------------------------- |
| Sessions     | New, save and resume on disposable git worktrees, with WIP commits          |
| Terminals    | Real PTYs, Claude Code with `--resume`, git shell, docking, saved layout    |
| Review       | Live read-only diff, "Open in VS Code"                                      |
| Job status   | Working, needs you, finished or failed on every session, with notifications |
| Insights     | Finished sessions, time in agents, commits, tokens and disk per workspace   |
| Workspaces   | Repository presets, agent rule, preparation command                         |
| Housekeeping | Folder cleanup, mosaic of all terminals, memory in the status bar           |
| Distribution | Windows installer (NSIS, unsigned), opt-in signed updater                   |
| Language     | English UI, with pt-BR as a full translation                                |
| Engineering  | 11 local quality gates, tests against real git repositories                 |

## Next, in suggested order

Effort: **Small** days, **Medium** a week or two, **Large** several weeks, **Extra large** a project of its own.
The order follows the maintainer's priorities, then dependencies: custom agents come first because the kanban
board and orchestration need to know which agent to start.

| #   | Item                                 | Effort       | Notes                                                                                                                                                                                                                 |
| --- | ------------------------------------ | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Custom agents                        | Medium       | A registry of agent definitions (command, arguments, how to resume) instead of two hardcoded ones. Needed before orchestration can pick workers.                                                                      |
| 2   | More languages and a language picker | Small        | `en.ts` defines the keys and `pt-BR.ts` is typed on them, so a language is one file. Needs a setting, and the Windows installer languages.                                                                            |
| 3   | Codex integration                    | Medium       | Spawn `codex`, find its conversation after the first message and resume it, as done for Claude Code. Includes job status (Codex `notify`) and its time in insights.                                                   |
| 4   | Kanban board with agents on cards    | Large        | Reverses ADR 0004, so it starts with a new ADR. A card links to a session, and a card can start an agent. Needs 1 (which agent); job status is already there.                                                         |
| 5   | Orchestration of agents in the app   | Extra large  | A lead agent splits work and runs workers in their own worktrees, each reporting status and diff. Needs 1 and 4. Highest risk: scope, cost control and what an agent may do without asking.                           |
| 6   | Whiteboard for planning              | Large        | Independent of the rest, so it can move earlier if it matters more. Check the license of any canvas library against [ADR 0005](docs/adr/0005-clean-room-no-agpl-code.md) first.                                       |
| 7   | macOS and Linux builds               | Medium/Large | `portable-pty` already covers both. The work is a CI build matrix, path and shell differences (job status has a PowerShell integration only), and macOS signing and notarization (which costs money). Last by choice. |

## Also on the list

- Windows code signing (removes the SmartScreen warning).
- Pull request and CI status per session, through the local `gh` CLI.
- Session notes (the field exists in the model and is not shown yet).
- A command palette and keyboard shortcuts.
- WSL terminals.
- A `CHANGELOG.md` generated from Conventional Commits.

## Post-MVP, not scheduled

Jira, hours and release reports, branch-vs-base and per-commit diffs, deleting branches after merges,
GitHub API integration, an in-app code viewer, a per-repo preparation script editor.

Ideas are welcome as issues labeled `post-mvp`.
