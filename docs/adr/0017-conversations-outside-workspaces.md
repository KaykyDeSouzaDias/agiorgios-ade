# 0017: Conversations, work in a plain folder outside any workspace

Status: Accepted
Date: 2026-12-17
Extends: [0003](0003-session-persists-worktree-disposable.md), [0007](0007-restore-by-session-id.md)

## Context

Everything in the app assumes a repository: a Session is a branch plus a disposable worktree, and Save and
Resume revolve around the WIP commit and the folder removal. Sometimes the user only wants to talk to
Claude in an ordinary folder, with no git. That folder is not disposable (it is the real thing), has no
branch and belongs to no workspace. The folder may later become a repository, even one that already holds
changes whose first commit is whatever the conversation produced.

## Decision

1. **A new context, Conversations, and a new record.** A `Conversation` (`id`, `name`, `folder`, `panes`,
   `layout`, `conversations` (Claude ids), `notes`, `gitPromptDismissed`, `createdAt`, `updatedAt`) lives in
   its own `conversations` list of the store. It is **not** a `Session` with a `kind`: a Session requires a
   workspace, a repo and a branch, and loosening that would weaken every rule built on it. The list is
   additive and defaults to empty, so the schema version does not change and old files load.
2. **Rail entry outside workspaces.** "Conversas" sits in the rail above the workspace list, with its own
   "+" ("Nova conversa": pick a folder with the native picker, optional name that defaults to the folder
   name). Its items open as tabs in the same strip as sessions.
3. **No Save and no Resume.** The folder is not removed and nothing is committed, so the save queue is not
   involved. A conversation opens Claude (`--session-id`, then `--resume`, ADR 0007) and a plain shell in
   its folder. Panes and layout are autosaved like a session's (ADR 0014), so closing the app and opening
   the conversation again restores them. "Delete" removes only the record; the folder stays.
4. **Git detection suggests the normal flow.** A command `folder_git_state(path)` returns `none`, or
   `repo { root, branch, hasCommits, dirty }` (a folder inside a repository counts, with the repo `root`).
   It runs when the conversation is created and each time it is opened or the window regains focus while it
   is open, never in the background. When the folder is a repository, a banner offers "Move to a session"
   and "Not now"; "Not now" is remembered in `gitPromptDismissed`. Nothing converts by itself.
5. **Converting moves the changes into a worktree; the base stays untouched.** "Move to a session" asks for a
   workspace, the base branch (default: the repo's current branch) and a new branch name, then:
   1. If the repo has no commit, the dialog says so and asks consent for an **empty initial commit** on the
      base branch (`git commit --allow-empty`). It is the only write to the base, and only after consent.
   2. `git worktree add -b <branch> <path> <base>` as in the funnel.
   3. The folder's uncommitted and untracked changes go to the worktree through git's shared stash:
      `git stash push -u` in the folder, `git stash apply` in the worktree, and `git stash drop` only after
      the apply succeeded. If the apply fails, the stash is kept and its name is shown.
   4. A Session is created with the conversation's panes, layout and Claude ids (`claude --resume` works
      from any directory), the Conversation record is deleted, and the user sees the usual session screen.
      The first save of that session makes the WIP commit, as always.
      Git-ignored files stay in the original folder; the dialog lists them, as Save does (ADR 0008).
6. **Boundary.** Folders are chosen through the dialog wrapper and stored by id; "open in VS Code" and
   terminals take the conversation id, never a path from the frontend. Git is driven through the CLI with
   argument arrays.

## Amendment: how the conversion was built

- `Session` gains `subdir` (additive, defaults to empty, no schema bump): where its terminals open inside
  the worktree. A conversation in a subfolder of a repository converts the whole repository, so without it
  the terminals would open at the root.
- The empty initial commit is written with `commit-tree` and `update-ref`, not `git commit`, so a file the
  user had already staged cannot end up in it.
- The base is not pulled: the changes are the folder's own, on top of the commit it is on. Any local branch can
  be the base; if the stash does not apply on it, the changes stay in a named stash (never dropped) and the
  dialog says so. A failure before anything moved removes the worktree and branch it just created.
- The git half (`conversation_convert`) and the record swap (`store_convert_conversation`, one write that adds
  the Session and removes the Conversation) are separate commands, like New session. The Mosaic lists the
  terminals of open conversations.

## Consequences

- Sessions keep their invariants (a workspace, a repo, a branch); Conversations stay simple.
- Delivered in three steps, each its own PR with tests: (1) record, store, rail, terminals, autosave;
  (2) `folder_git_state` and the banner; (3) the conversion flow, tested against real temporary repos
  (no commits, dirty, clean, apply failure).
- Cleanup and the diff panel do not apply to a Conversation. The Mosaic lists its terminals.
- The conversion is the only place the app writes to a base branch, and only the empty initial commit the
  user agreed to. This is a deliberate, narrow exception to "the repo stays untouched" and the manual-git rule.

## Decided

- The Mosaic ("Todas") includes the terminals of open Conversations.
- Git-ignored files stay in the original folder and the conversion dialog lists them, as Save does.
- A folder inside a larger repository converts the whole repository (its root), never just the subfolder: a
  worktree is always the full repo. The terminals open at the same relative subfolder inside the worktree,
  and the changes of the whole repo move with it.
