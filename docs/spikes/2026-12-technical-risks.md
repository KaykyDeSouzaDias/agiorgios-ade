# Spike: the four technical risks

Branch `spike/technical-risks`, 2026-12-03. Windows 11, Claude Code 2.1.336, git 2.37, release build of
the skeleton. Each risk from [architecture.md](../architecture.md) was tested for real, not reasoned about.

| #   | Risk                                       | Result                                                                                       |
| --- | ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| 1   | `claude --resume` after recreating the dir | Works, and does **not** depend on the path. [ADR 0007](../adr/0007-restore-by-session-id.md) |
| 2   | Memory with 1, 5 and 10 ConPTY terminals   | Acceptable idle; CPU-bound under sustained output. Found and fixed a real bug.               |
| 3   | Removing a folder in use on Windows        | `git` half-removes it. Terminals must be closed first.                                       |
| 4   | Gitignored files                           | Silently deleted by `git worktree remove`. Needs a design decision.                          |

## 1. `claude --resume`

Throwaway repo, worktree at `wt/repo-feat-x`. A one-shot `claude -p` told the model a secret number;
then the worktree was removed and the conversation resumed with `claude -p --resume <id>`:

| Resume from                                   | Result            |
| --------------------------------------------- | ----------------- |
| same path, worktree removed and recreated     | remembered (4217) |
| another worktree path of the same repo        | remembered        |
| a directory unrelated to the repo             | remembered        |
| id chosen up front with `--session-id <uuid>` | remembered        |

Claude Code stores the transcript under `~/.claude/projects/<sanitized cwd>/<id>.jsonl`, but resuming by
**explicit id** finds it from any directory (it writes a copy under the new directory). So the worktree
path does not have to be stable for conversations to come back, and the app can choose the id itself
(`--session-id`) instead of discovering it afterwards.

Not covered: the interactive TUI (`claude --resume <id>` in a terminal) was not driven, only the
non-interactive mode; the behaviour is undocumented and may change between Claude Code versions.

## 2. Memory and load

Harness: [harness/](harness/) (an env-driven grid of N terminals plus `measure-terminals.ps1`, which sums
the whole process tree: app, WebView2, shells, conhost). "Load" makes every shell print 40 lines of ~110
characters in a loop with 50 ms pauses. Private memory, MB; CPU is cumulative seconds over a ~30 s run.

| Terminals | Idle: private / working set | Load: private / working set | Load: CPU seconds (WebView2 / app / shells+conhost) |
| --------- | --------------------------- | --------------------------- | --------------------------------------------------- |
| 1         | 242 / 466                   | 331 / 566                   | 36 (23 / 6 / 6)                                     |
| 5         | 474 / 795                   | 614 / 952                   | 105 (55 / 21 / 28)                                  |
| 10        | 759 / 1200                  | 1002 / 1461                 | 176 (88 / 33 / 55)                                  |

- Fixed cost: ~190 MB for the app and WebView2 (6 processes). Each extra terminal costs ~55 MB, almost all
  of it the PowerShell process (+1.4 MB conhost). Idle, 10 terminals is under 1 GB.
- Under constant heavy output, 10 terminals use about 3 cores in WebView2 and 1 in the Rust process. That load
  is synthetic and harsher than agents, which print in bursts, but it shows where the limit is.
- Tried `@xterm/addon-webgl`: no measurable gain (83 s vs 87 s WebView2 CPU at 10 terminals; it is not
  verified that it activated), so it was not kept.
- After the fix below, no shell survived closing the app (0 processes left in every run).

**Bug found and fixed** (`421e71f`): with 5 terminals only one shell ever loaded; the other four sat at
0.5 MB forever. ConPTY emits `ESC[6n` when the shell starts and prints nothing until it is answered, and the
pane subscribed to `pty-data` only after `spawn` returned, so the query was emitted before anyone listened.
One terminal won the race, several lost it. `pty.ts` now has one listener started before the first spawn
and buffers output for terminals that have not subscribed yet.

### What can be reduced

Where the memory goes with 5 idle terminals (private MB): shells 267, WebView2 229, conhost 7, app 5. At 10
terminals the shells are ~70% of the total, so the biggest lever is the shell, not the app.

| Lever                                    | Measured                                              | Verdict                                                 |
| ---------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------- |
| Shell: `cmd.exe` vs `powershell.exe` 5.1 | 6.7 MB vs 57 MB per idle process                      | Real, but it is the user's choice of shell              |
| WebView2 `--in-process-gpu`              | 229 -> 209 MB (-20 MB, one process fewer)             | Small; a GPU crash would take the whole UI. Not adopted |
| WebView2 `--renderer-process-limit=1`    | 229 -> 233 MB                                         | No effect                                               |
| `@xterm/addon-webgl`                     | no CPU gain (83 s vs 87 s at 10 terminals under load) | Not adopted                                             |

Not measured, ordered by expected value: (1) keep the shell the user already uses but let a terminal pick a
lighter one (`cmd`, or `pwsh` if installed); (2) unmount xterm for terminals that are not on screen while the
PTY keeps running, with the Rust side holding a bounded replay buffer, which cuts both WebView2 memory and CPU
for hidden terminals; (3) coalesce output chunks on the Rust side (~16 ms) before emitting; (4) cap scrollback.
Do (2) and (3) when there is a real tab layout to hide terminals behind, not before.

## 3. Removing a folder in use

A process whose working directory is the worktree (what an open terminal is) was kept alive while running
`git worktree remove`:

- git exits 255 with `failed to delete '...': Permission denied`, but it has **already unregistered** the
  worktree. The folder remains, empty. A second `remove` then fails with `is not a working tree`.
- An empty leftover folder does **not** block `git worktree add` at the same path, and `git worktree prune`
  clears a registration whose folder is gone.

So the Save flow is: kill every terminal of the session, wait for the processes to exit, then remove; on
"Permission denied" retry briefly, never assume the worktree is still registered. Not tested: processes
spawned _by_ the shell (a dev server, `node`) that outlive `child.kill()` and keep the folder locked. The
real fix needs killing the process tree (Windows job object), to be done with the Save feature.

## 4. Gitignored files

In a worktree with an ignored `.env` and `node_modules/`:

- A folder with an untracked file is refused (`contains modified or untracked files`); that is the case
  the WIP commit covers.
- A folder whose only extra files are **ignored** is removed **without any warning**, `.env` included,
  and recreating the worktree brings back only tracked files.

"Save session" as designed would therefore delete `.env` silently. Options to decide before building Save:
(a) list the ignored files that will be lost and ask; (b) a per-repo list of paths to copy out and back;
(c) a per-repo preparation command run on every resume (`pnpm install`, copy `.env` from the main repo).
Recommendation: (c) plus (a) as a safety net.

**Applied** ([ADR 0008](../adr/0008-ignored-files-and-preparation-command.md)): `git::ignored_paths` and
`git::worktree_remove_guarded` refuse to remove while ignored files exist unless the loss is accepted, and
`prepare::run` executes the per-repo preparation command in the new worktree (`AGIORGIOS_REPO` points at the
main repo). Tested against real repos and a real shell; the UI and persistence that use them come with Save.
