# 0014: Save records the terminals, their layout and hand-started conversations

Status: Accepted
Date: 2026-12-13
Extends: [0007](0007-restore-by-session-id.md)

## Context

Resume reopened only Claude and the git shell. Extra terminals, their arrangement and the Claude
conversations started by hand in them were lost. Claude prints no conversation id when the user just
types `claude`, so the app had nothing to resume.

## Decision

1. A `Session` gains two additive fields, `panes` (id, kind, folder of each terminal) and `layout` (the
   dock arrangement as opaque JSON text). Both default to empty, so the schema version does not change and
   old files load. A patch that omits them leaves them alone.
2. Save snapshots them before the terminals close. When no terminal ran in this app run, the previous
   snapshot is kept.
3. Resume reopens Claude, the shell and every extra terminal in its folder, typing `claude --resume <id>`
   where the pane held a conversation, and writes the saved layout back before the dock mounts.
4. The app notes when the user submits a line starting with `claude` in a terminal. At Save, it lists the
   transcript files (names and dates only, never contents) that Claude created in that terminal's project
   folder since then and assigns the oldest one no other pane owns. The Rust command is
   `claude_conversations_since`.

## Consequences

- Sessions saved before this change have no panes; they reopen as before.
- Discovery assumes Claude's project folder naming (non-alphanumerics become `-`), and a conversation with
  no message has no transcript, so it cannot be resumed. Only the first `claude` typed in a terminal counts.
- Persisted state still holds references only.
