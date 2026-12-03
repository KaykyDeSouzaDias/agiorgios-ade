# 0003: Sessions persist, worktrees are disposable

Status: Accepted
Date: 2026-12-01

## Context

The maintainer often returns to a branch created earlier and reopens the session that holds the whole
development context (agent conversations). Worktrees, in contrast, are heavy (checkout + dependencies)
and are not needed once work pauses. An earlier idea (delete the worktree after every commit) was rejected: on Windows a folder in use by processes cannot be removed, and automatic deletion is surprising.

## Decision

- A **Session** persists: name, repo, branch, references to agent conversations, notes. Never transcripts.
- A **Worktree** is derived and disposable, recreated on demand at a **deterministic path**.
- **Save session** = WIP commit if dirty + close terminals + `git worktree remove`. One option only; nothing pushed.
- **Resume session** = recreate the worktree at the same path + reopen conversations.
- **Cleanup list** is a bulk Save session; it never deletes sessions or branches.
- Before creating a branch from a base, the app runs `git pull --ff-only` on it.

## Consequences

- Disk cost of a saved session is near zero.
- Gitignored files (`.env`, `node_modules`) are lost on remove; a per-repo preparation script is probably needed (open question).
- **Risk to confirm in the first spike:** `claude --resume` must find the conversation when the worktree returns at the same path.
