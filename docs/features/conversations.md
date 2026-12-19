# Conversations

![Conversations](../assets/features/conversations.gif)

Talk to Claude Code in a plain folder, with no git and no workspace.

**Conversas** sits in the rail above the workspaces. Its "+" opens the folder picker and the conversation takes the folder's name. A conversation is Claude Code and a shell in that folder, and it opens as a tab beside your sessions (with a chat icon instead of a status dot).

- **No Save, Resume or cleanup.** There is no worktree to remove, so the terminals and their arrangement are saved as you work. Reopen the conversation and they come back, with the Claude Code conversation resumed by id.
- **Closing the tab keeps the terminals running.** "Delete conversation" closes them and removes only the record; your folder is never touched.
- **The mosaic includes them.** The [All tab](mosaic.md) shows the terminals of every open conversation next to those of your sessions.

## When the folder becomes a repository

The folder may start plain and turn into a git repository later. When you open the conversation, and whenever the window regains focus, the app asks git (read-only) and, if it found a repository, shows a banner with the repository root and whether it has commits or changes. "Not now" is remembered.

**Move to a session** turns the conversation into a normal [session](sessions.md):

1. Pick the workspace, the base branch and the new branch name, and optionally a session name.
2. A repository with no commit offers an **empty initial commit** on its branch. Nothing moves without your consent.
3. The app creates the branch and its worktree, then moves uncommitted and untracked changes there through a git stash. The original folder goes back to its last commit.
4. The session keeps the conversation's terminals, layout and Claude Code conversations, and the conversation record is removed.

Details worth knowing:

- **The whole repository moves**, even when the conversation sits in a subfolder. The session's terminals open in that same subfolder again.
- **Git-ignored files stay** in the original folder. The dialog lists them.
- **If the changes cannot be applied** in the worktree, they stay in a named git stash and the dialog says so. Nothing is lost.
- The base branch is not pulled.

Decision record: [ADR 0017](../adr/0017-conversations-outside-workspaces.md).

<sub>[Back to the README](../../README.md#features)</sub>
