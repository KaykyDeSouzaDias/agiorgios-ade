# Conversations

Work with Claude or a shell in a plain folder, outside any workspace and without git. Decision:
[ADR 0017](../../adr/0017-conversations-outside-workspaces.md) (accepted; step 1, the record, the rail entry and the terminals, is built).

## Language

- **Conversation**: a persistent record of a folder the user works in, its terminals and Claude ids. Not a
  Session: it has no workspace, no branch and no worktree.
- **Folder**: the real directory the user picked. The app never removes or commits it.
- **Move to a session**: the conversion of a Conversation whose folder became a repository, into a Session
  with a branch and a worktree, carrying the uncommitted changes with it.

## Rules

- A Conversation has no Save, Resume or cleanup; it only opens, autosaves its panes and layout, and deletes
  (the record only).
- Git is detected, never assumed; the app suggests the normal flow and never converts on its own.
- Conversion writes to the base branch only to make an empty initial commit the user agreed to.
