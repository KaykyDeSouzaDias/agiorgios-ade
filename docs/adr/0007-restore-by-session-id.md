# 0007: Agent conversations are restored by id, not by folder

Status: Accepted
Date: 2026-12-03

## Context

[ADR 0003](0003-session-persists-worktree-disposable.md) makes the worktree disposable: Save removes the
folder and Resume recreates it. The open question was whether `claude --resume` still finds the conversation,
because Claude Code keeps transcripts under a directory named after the working directory. The spike
([docs/spikes/2026-12-technical-risks.md](../spikes/2026-12-technical-risks.md)) showed that resuming by an
explicit id works after the folder was removed and recreated, from a different worktree path, and from an
unrelated directory, and that the id can be chosen with `--session-id`.

## Decision

- The app generates a UUID for each agent conversation and starts it with `claude --session-id <uuid>`.
  The session stores that id (a reference, never the transcript).
- Resume starts `claude --resume <uuid>` in the recreated worktree.
- The worktree path stays deterministic for the user's convenience (editors, dev servers, muscle memory), but
  nothing about conversation restore depends on it.

## Consequences

- The id is known from the start, so nothing has to scrape `~/.claude/projects/` to find it.
- The behaviour is observed, not documented: the first release needs a test that fails loudly if a Claude Code
  update stops resuming by id from another directory. The interactive TUI was not driven in the spike.
- Other agents (Codex, shells) keep their own restore story; this ADR is about Claude Code only.
