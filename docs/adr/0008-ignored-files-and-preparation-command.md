# 0008: Ignored files are never deleted silently; a preparation command restores them

Status: Accepted
Date: 2026-12-03

## Context

[ADR 0003](0003-session-persists-worktree-disposable.md) makes the worktree disposable. The spike
([docs/spikes/2026-12-technical-risks.md](../spikes/2026-12-technical-risks.md), risk 4) showed that
`git worktree remove` deletes files ignored by git (`.env`, `node_modules/`) **without any warning**, and
that a recreated worktree only gets tracked files back. A Save that follows ADR 0003 literally would
destroy a `.env` that exists nowhere else.

## Decision

1. **No silent loss.** The Rust layer exposes `worktree_remove_guarded`: it lists the ignored paths first
   and refuses to remove while any exist, returning the list. Only an explicit `accept_ignored_loss` (the
   user confirmed in the Save dialog, which shows the list) lets the removal proceed. Uncommitted work is
   still refused by git itself and covered by the WIP commit.
2. **A preparation command per repo**, stored in the user's own repo preset (app data), run in the new
   worktree on every Resume with `AGIORGIOS_REPO` pointing at the main repo, for example
   `pnpm install; Copy-Item $env:AGIORGIOS_REPO\.env .env`. This restores what the guard would otherwise
   have to ask about. A failing command is reported, and the session still opens.
3. **The command never comes from the repository.** It runs a shell string, which is the one exception to
   the "no shell-string commands" rule in [conventions](../conventions.md); because of that it is only read
   from the user's local preset, never from a file inside the repo (a cloned repo must not be able to run
   code on Resume).

## Consequences

- Save has two outcomes before removing anything: clean, or "these ignored files will be deleted, continue?".
- The preparation command is user-trusted code: the UI must show it before the first run and make it editable.
- Not done yet (needs the persistence layer and the UI): the preset field, the Save dialog and the Resume
  wiring. The Rust building blocks (`git::ignored_paths`, `git::worktree_remove_guarded`, `prepare::run`)
  are in place and tested against real repos and a real shell.
- No timeout on the preparation command yet; a hung `pnpm install` would block Resume. Add one when the
  command is wired to the UI.
