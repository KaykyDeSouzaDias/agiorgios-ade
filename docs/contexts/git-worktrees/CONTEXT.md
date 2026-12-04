# Git & Worktrees

How a Session gets its folder and how that folder goes away safely. The app drives the **git CLI**;
the user keeps manual control (a dedicated git terminal per Session). The app never merges or pushes.

## Language

**Repo preset**:
A saved repo folder (name + path) so the user doesn't browse for it on every new Session. Offered in the new-session form; "Other folder…" + "Save as preset" adds one.

**Base branch**:
The branch a new branch is created from. **Always typed by the user**, never preset or defaulted (repos differ: `main`, `master`, `develop`). Validated against the repo when known.
_Avoid_: Hard-coding `main`

**Funnel**:
The repo folder stays on the base branch, untouched; every Session works in its own worktree.

**Worktree**:
A separate folder for one branch, sharing the repo's `.git`. Disposable. Path: `<root>\wt\<workspace-slug>\<repo>-<branch>` ([ADR 0010](../../adr/0010-store-and-worktree-path.md)). The git funnel (`git/funnel.rs`, `git/save.rs`) computes it only through `store::paths::worktree_path`, taking the workspace slug and the repo path; `a/b` and `a-b` share a folder, so the second is refused with `pathExists`.

**WIP commit**:
`wip: <session name>`, made by the app on Save session when the folder is dirty. Undo before pushing with `git reset --soft HEAD~1`.

## Commands (reference)

- New branch: `git pull --ff-only` (on the base) → `git worktree add -b <branch> <path> <base>`
- Existing branch: `git worktree add <path> <branch>`
- Recreate from remote: `git fetch` → `git worktree add --track -b <branch> <path> origin/<branch>`
- Remove: `git worktree remove <path>` (git refuses dirty folders; the app WIP-commits first). Git deletes ignored files silently, so the app first lists them (`ignored_paths`) and removes through `worktree_remove_guarded`, which refuses until the loss is accepted. Terminals must be killed and have exited before removing (a live process turns the removal into a half-removed folder).
- Push (user, manual): `git push -u origin <branch>` from inside the worktree

## Rules

- `git pull --ff-only` before creating a branch. If it fails (offline, diverged base), tell the user and let them cancel or continue from the local base. Never merge silently.
- The same branch cannot be in two worktrees (git refuses; the form disables in-use branches).
- Terminals/processes must be closed before removing a folder (Windows locks it).
- Removing a worktree never deletes the branch. The MVP never deletes branches.
