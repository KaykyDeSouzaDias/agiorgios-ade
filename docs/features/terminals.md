# Real terminals

![Real terminals](../assets/features/terminals.gif)

Every pane is a real PTY. Claude Code and a git shell open together; add more terminals, drag them, resize them.

## What a pane is

A real pseudo-terminal (`portable-pty`, ConPTY on Windows) rendered with `xterm.js`. Terminals keep running while you look at another session or a workspace page; only closing the session's panes kills them.

## Defaults

- **Claude Code** starts with `claude --session-id <uuid>` and comes back with `claude --resume <uuid>` once its transcript exists.
- A **git shell** in the worktree. The app never merges or pushes for you: that is your shell, your call.

## Status

Each card header says whether its terminal is working, waiting for you, finished or failed. See [job status](job-status.md).

## Layout

- "New terminal" opens a shell in the session folder; its arrow offers the repository folder too.
- Drag a pane by its header to the edge of another to place it beside or above it; drag the line between two to resize. Panes are never stacked as tabs.
- The arrangement is remembered per session.
- The status bar shows the terminal count and the memory used by the app and every process below it.

![A session with Claude Code on top and a git shell below](../assets/screenshots/session.png)

<sub>Screenshots and GIFs use sample data. [Back to the README](../../README.md#features)</sub>
