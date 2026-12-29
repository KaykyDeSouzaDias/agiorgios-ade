# Save and Resume

![Save and Resume](../assets/features/save-resume.gif)

Save a session to free the disk and keep the work: a WIP commit, the conversation ids and the terminal layout. Saving runs in the background, so you keep working. Resume rebuilds everything in the same place.

Saving removes the folder, not the work.

## Save

- Makes a `wip: <name>` commit if there are uncommitted changes.
- Lists the **git-ignored files** that go with the folder (`.env`, `node_modules`) and asks you to accept losing them, because `git worktree remove` deletes them silently ([ADR 0008](../adr/0008-ignored-files-and-preparation-command.md)).
- Closes the terminals, kills the process tree, removes the worktree. The branch stays.
- Records the terminals and their arrangement ([ADR 0014](../adr/0014-save-the-terminals-and-their-layout.md)).

## The queue

Confirming the Save dialog closes it and the session's tab, and queues the save. [New sessions](sessions.md#created-in-the-background) are created through the same queue. Nothing else blocks.

- **One at a time.** Queued jobs run in order, so a locked folder cannot stall the others.
- **Locked in the rail.** A session that is waiting or being saved shows a lock and cannot be opened until it ends. A failed save unlocks it.
- **The bell.** Beside the window controls, it lists each job (waiting, saving or creating, saved or created, or failed with the reason) and shows a badge for what is running or unread. When files are left that the app will not delete, the entry has an "Open folder" button. "Clear finished" empties the list.
- **A toast** tells you when a job finishes or fails, whatever page you are on.
- **The queue lives in memory.** If you close the window while jobs are waiting or running (the X, Alt+F4, the taskbar), the app asks first, because quitting interrupts them.
- **Folder cleanup** uses the same queue.

## Resume

- Recreates the worktree at the same path and runs the repository's **preparation command** (copy `.env`, install dependencies).
- Reopens Claude Code with `claude --resume <uuid>` ([ADR 0007](../adr/0007-restore-by-session-id.md)), the git shell and every extra terminal, in the layout you left.

## Delete

"Delete session" is offered for saved sessions only and removes the record; the branch stays.

![Save session dialog](../assets/screenshots/save.png)

<sub>Screenshots and GIFs use sample data. [Back to the README](../../README.md#features)</sub>
