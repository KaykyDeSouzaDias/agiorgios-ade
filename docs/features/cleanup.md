# Folder cleanup

![Folder cleanup](../assets/features/cleanup.gif)

See every active worktree with its size, state and idle time, and save the stale ones in a single step.

**Folder cleanup** (bottom of the rail) is a table of every active session's folder.

| Column          | Meaning                                       |
| --------------- | --------------------------------------------- |
| Session, branch | which worktree                                |
| Size            | disk used by the folder                       |
| State           | `clean`, or `N changes: becomes a WIP commit` |
| Pushed          | whether the branch is on the remote           |
| Idle            | days since the last activity                  |

- It pre-selects rows that are clean, pushed and idle for 3 days or more.
- "Save selected" saves them one by one, with the same Save as the single dialog.
- Rows with git-ignored files need one checkbox accepting their loss. A row that fails stays with its message.
- It reads git only; nothing is fetched.

![The Folder cleanup dialog](../assets/screenshots/cleanup.png)

<sub>Screenshots and GIFs use sample data. [Back to the README](../../README.md#features)</sub>
