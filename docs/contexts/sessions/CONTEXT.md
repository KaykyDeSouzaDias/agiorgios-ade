# Sessions

The persistent unit of work. A Session is a branch of a repo plus the context around it: agent
conversations, notes, and (only while active) a worktree and terminals. Covers save/resume, delete
and the cleanup list. Does not cover how git is driven (see Git & Worktrees).

## Language

**Session**:
A named piece of work tied to one repo and one branch. Persists across app restarts and across the
worktree being removed. Stores references only (conversation ids, notes), never transcripts.
_Avoid_: Task, Card, Tab

**Active (session)**:
A Session that currently has a worktree folder and running terminals.

**Saved (session)**:
A Session with no folder and no terminals. Name, repo, branch, conversation references and notes are kept. Shown in the list as "guardada" (hollow dot).
_Avoid_: Closed, Archived, Ended

**Save session** (action):
If there are uncommitted changes, make a WIP commit (`git add -A` + `git commit -m "wip: <session name>"`), close the terminals, remove the worktree. Nothing is pushed. Only one option for dirty folders: WIP commit.
_Avoid_: Close, End (older wording)

**Resume session** (action):
Recreate the worktree at the same deterministic path, reopen the git terminal and the agent conversations (`claude --resume <id>`, [ADR 0007](../../adr/0007-restore-by-session-id.md)). Does not `git pull`.

**Delete session** (action):
Forget the Session. Needs confirmation. The branch and its commits stay.

**Cleanup list**:
Lists active Sessions with folder size, clean/dirty, pushed or not, days idle. Pre-checks rows that are clean + pushed + idle ≥ 3 days. "Save selected" is a bulk Save session; it frees folders only.

## Rules

- A Session's worktree path never changes, for the user's convenience (editors, dev servers). Conversation restore does not need it: it goes by id ([ADR 0007](../../adr/0007-restore-by-session-id.md)).
- A branch has at most one Session; a branch already open or saved in a Session cannot start a new one (the form points to the existing Session).
- Saving never loses work: dirty folders are WIP-committed first; gitignored files (`.env`, `node_modules`) are the only things lost with the folder, and `git worktree remove` deletes them without warning, so Save must handle them explicitly (see the spike, risk 4).
