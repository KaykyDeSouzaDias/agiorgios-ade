# Sessions

![Sessions](../assets/features/sessions.gif)

Open a branch as a session: the base is pulled with `--ff-only` and an isolated git worktree opens next to your repo. Two branches run at once.

A **session** is a branch plus its agent conversations. The folder behind it (a git _worktree_) is disposable.

## How it works

1. Pick a repository (a workspace preset, or any folder) and type the base branch.
2. Type a new branch name, or pick an existing one.
3. The app runs `git pull --ff-only` on the base, then `git worktree add -b <branch> <path> <base>`
   (or `git worktree add <path> <branch>` for an existing branch).
4. The terminals open in the new folder.

## Good to know

- The worktree path is deterministic: `<root>\wt\<workspace-slug>\<repo>-<branch>`, so the same session always gets the same folder ([ADR 0010](../adr/0010-store-and-worktree-path.md)).
- A branch that already exists, or already has a session in that repo, is refused as you type. A failed pull offers "Open with the local base".
- The same branch can never be in two worktrees (git forbids it).
- The repo folder itself stays on its base branch, untouched.

![New session dialog](../assets/screenshots/new-session.png)

<sub>Screenshots and GIFs use sample data. [Back to the README](../../README.md#features)</sub>
