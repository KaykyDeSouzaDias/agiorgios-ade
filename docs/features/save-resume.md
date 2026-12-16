# Save and Resume

![Save and Resume](../assets/features/save-resume.gif)

Save a session to free the disk and keep the work: a WIP commit, the conversation ids and the terminal layout. Resume rebuilds everything in the same place.

Saving removes the folder, not the work.

## Save

- Makes a `wip: <name>` commit if there are uncommitted changes.
- Lists the **git-ignored files** that go with the folder (`.env`, `node_modules`) and asks you to accept losing them, because `git worktree remove` deletes them silently ([ADR 0008](../adr/0008-ignored-files-and-preparation-command.md)).
- Closes the terminals, kills the process tree, removes the worktree. The branch stays.
- Records the terminals and their arrangement ([ADR 0014](../adr/0014-save-the-terminals-and-their-layout.md)).

## Resume

- Recreates the worktree at the same path and runs the repository's **preparation command** (copy `.env`, install dependencies).
- Reopens Claude Code with `claude --resume <uuid>` ([ADR 0007](../adr/0007-restore-by-session-id.md)), the git shell and every extra terminal, in the layout you left.

## Delete

"Delete session" is offered for saved sessions only and removes the record; the branch stays.

![Save session dialog](../assets/screenshots/save.png)

<sub>Screenshots and GIFs use sample data. [Back to the README](../../README.md#features)</sub>
