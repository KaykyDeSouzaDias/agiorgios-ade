# Sessions

![Sessions](../assets/features/sessions.gif)

Open a branch as a session: the base is pulled with `--ff-only` and an isolated git worktree opens next to your repo. Two branches run at once.

A **session** is a branch plus its agent conversations. The folder behind it (a git _worktree_) is disposable.

## How it works

1. Pick a repository (a workspace preset, or any folder) and type the base branch.
2. Type a new branch name, or pick an existing one.
3. The app runs `git pull --ff-only` on the base, then `git worktree add -b <branch> <path> <base>`
   (or `git worktree add <path> <branch>` for an existing branch).
4. The git-ignored files you marked are copied into the new folder.
5. The terminals open there when you open the session.

## Created in the background

"Create session" closes the dialog at once and hands the work to the [queue](save-resume.md#the-queue), so you keep working. The workspace lists the session with a spinner until it exists. The bell offers to open it when it is ready or, when it failed, shows the reason and lets you review and try again.

## Ignored files

A new worktree only holds tracked files. The dialog lists the repository's git-ignored paths: files such as `.env` start marked, folders such as `node_modules/` start unmarked. A file the branch already has is never overwritten, links and junctions are not followed, and a path that could not be copied is named in a toast while the session opens anyway. The choice is not stored, and Resume still relies on the preparation command ([ADR 0019](../adr/0019-copy-ignored-files-into-new-worktrees.md)).

## Good to know

- The worktree path is deterministic: `<root>\wt\<workspace-slug>\<repo>-<branch>`, so the same session always gets the same folder ([ADR 0010](../adr/0010-store-and-worktree-path.md)).
- A branch that already exists, or already has a session in that repo, is refused as you type. A failed pull offers "Open with the local base".
- The same branch can never be in two worktrees (git forbids it).
- The repo folder itself stays on its base branch, untouched.

![New session dialog](../assets/screenshots/new-session.png)

<sub>Screenshots and GIFs use sample data. [Back to the README](../../README.md#features)</sub>
