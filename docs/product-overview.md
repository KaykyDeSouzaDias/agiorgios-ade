# Product overview

## What it is

A lightweight terminal multiplexer / "ADE" for people who run several coding agents (Claude Code,
Codex) and plain shells at once, across several repos. Inspired by Alethe and Orca; **no code is
copied** from either (see [ADR 0005](adr/0005-clean-room-no-agpl-code.md)).

- **Local-first**: no account, no server, no telemetry by default. State lives on the user's machine.
- **Windows-first**: ConPTY, Windows paths and Windows process rules are the primary target; macOS/Linux follow.
- **Manual git**: the app never merges or pushes on its own. Each session has a dedicated git terminal.
- **Open source** under MIT ([ADR 0002](adr/0002-license-mit.md)).

## The funnel (core flow)

1. The repo stays on its base branch (`main`, `master`, `develop`...) on the machine, untouched.
2. **New session**: the user picks the repo folder (or a saved preset), types the base branch and a
   new branch name. The app runs `git pull --ff-only` on the base, then
   `git worktree add -b <branch> <path> <base>` (or `git worktree add <path> <branch>` for an existing branch).
   The git-ignored files the user marked (`.env`, ...) are copied from the repo ([ADR 0019](adr/0019-copy-ignored-files-into-new-worktrees.md)).
3. The user works in that worktree (terminals, agents, the read-only diff panel) and pushes manually.
4. **Save session**: the app makes a WIP commit if there are uncommitted changes, closes the terminals
   and removes the worktree. The session stays in the list.
5. **Resume session**: the app recreates the worktree at the same path and reopens the agent conversations.

Two branches of the same repo can be active at the same time because each session has its own folder.
The same branch can never be in two worktrees.

## Session vs worktree

|            | Session                                                 | Worktree                            |
| ---------- | ------------------------------------------------------- | ----------------------------------- |
| Persists   | yes: name, repo, branch, conversation references, notes | no: disposable, recreated on demand |
| Costs disk | almost nothing                                          | the whole checkout + dependencies   |
| Removed by | "Delete session" (branch stays)                         | "Save session" and the cleanup list |

## Prototype (the current spec)

`docs/design/agiorgios-prototipo.html` (interactive, fake data, in Portuguese) and
`docs/design/agiorgios-fluxo.html` (flowcharts). Published copies are linked from the README when the
repo goes public. When the prototype and these docs disagree, fix the docs or ask the maintainer.

## Out of MVP

See the bottom of `CONTEXT-MAP.md` and [ADR 0004](adr/0004-mvp-scope-no-cards.md).
