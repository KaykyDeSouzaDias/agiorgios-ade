# 0019: New session can copy git-ignored files into the worktree

Status: Accepted
Date: 2026-12-28

## Context

A new worktree only holds tracked files, so a project that needs a `.env` or a local config fails to
run until the user copies it from the main repo by hand. [ADR 0008](0008-ignored-files-and-preparation-command.md)
restores such files with a preparation command, but only on Resume, and it has to be written by hand.

## Decision

1. New session lists the repo's git-ignored paths. Files start marked; folders (`node_modules/`,
   `target/`) start unmarked, being large and usually rebuilt.
2. The marked paths are copied after `git worktree add`. Only paths git itself lists as ignored are
   accepted. A file the branch already has is never overwritten.
3. Links and junctions are not followed or recreated: they can point back into the main repo.
4. A copy the checked-out branch does not ignore is removed again, so a secret cannot reach the WIP
   commit.
5. A path that could not be copied is reported; the session opens anyway.

## Consequences

- Resume is unchanged: it still relies on the preparation command. The choice is not stored.
