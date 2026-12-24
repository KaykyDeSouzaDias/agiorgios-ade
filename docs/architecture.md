# Architecture

## Stack

- **Tauri 2** — Rust backend, WebView2 on Windows. Anything that touches the OS lives in Rust.
- **React + TypeScript** (strict) — UI only; talks to Rust through typed Tauri commands/events.
- **Tailwind CSS + Radix UI** — styling, and our own components over Radix primitives ([ADR 0013](adr/0013-radix-component-catalogue.md)).
- **Zustand** — client state, one store slice per context (see [[conventions]]).
- **xterm.js** — terminal rendering. **`portable-pty`** (ConPTY on Windows) — the real PTYs, in Rust.
- **CodeMirror 6** — only when a code viewer is added (post-MVP), loaded on demand.
- **pnpm** package manager (pinned in `package.json`), **Vite** bundler. See [ADR 0001](adr/0001-stack.md).

## Directory layout (target)

```
src/                    # React app
  features/<context>/   # one folder per context in CONTEXT-MAP.md (components, store slice, hooks)
  components/ui/        # the component catalogue (Radix skins); always use it
  lib/                  # typed wrappers over Tauri commands, small pure helpers
src-tauri/
  src/
    git/                # worktree, pull, WIP commit, status/diff (shells out to the git CLI)
    pty/                # PTY lifecycle, resize, write, kill
    store/              # persistence of sessions/workspaces/presets (JSON on disk)
    commands.rs         # the only surface exposed to the frontend
scripts/gates/          # local quality gates (see testing.md, ADR 0006)
docs/                   # this documentation set (see docs/CLAUDE.md)
```

## Rules of the boundary

- The frontend **never** spawns processes or reads the disk directly. Everything goes through a
  Tauri command in `commands.rs`, which is the audited surface (see [[open-source]] on security).
- The one exception besides the folder picker is the updater (`tauri-plugin-updater`, permissions `updater:allow-check` and `updater:allow-download-and-install`), wrapped in `src/lib/updater.ts`: it contacts only the endpoint fixed in `tauri.conf.json`, only when the user clicks, and installs only a signature-checked installer ([ADR 0016](adr/0016-opt-in-updater.md)).
- Windows notifications (`tauri-plugin-notification`, wrapped in `src/lib/notify.ts`) tell about a job the user is not looking at ([ADR 0018](adr/0018-job-status-from-hooks.md)).
- The native folder picker is an exception too (`tauri-plugin-dialog`, permission `dialog:allow-open` only), wrapped in `src/lib/dialog.ts`. It returns a path the user chose; it reads nothing.
- Git is driven through the **git CLI**, not a library: behavior must match what the user sees in
  their own terminal. Every call is argument-array based (no shell string interpolation).
- Persisted state stores **references only** (session metadata, conversation ids), never transcripts or file contents.
- The worktree path is deterministic: `<root>\wt\<workspace-slug>\<repo>-<branch>` ([ADR 0010](adr/0010-store-and-worktree-path.md)). Same session, same folder.

## Terminals in the UI

Terminals outlive the page that shows them (`src/features/terminals/registry.ts`): each pane keeps its xterm and
PTY while the user looks at another session or a workspace page, and only closing the session's panes kills them.
An active session opens two panes in its worktree: Claude Code (typed as `claude --session-id <uuid>` the first
time; `claude --resume <uuid>` afterwards, ADR 0007, but only when `claude_conversation_exists` finds its transcript: Claude saves one after the first message, so an id never used is started again with `--session-id`) and a git shell. "Abrir no VS Code" takes the session id, not a
path, so the frontend can only open folders the app created. While a session is active, its open terminals and their arrangement are written to the session record as they change (`src/features/sessions/autosave.ts`, debounced), so closing the app without saving the session reopens them as they were; Save still records them and removes the worktree. The status bar memory is the app process plus every
process below it (`sysinfo`, `src-tauri/src/memory.rs`).

## Job status

`src-tauri/src/jobs` ([ADR 0018](adr/0018-job-status-from-hooks.md)): every terminal gets its pane id in the
environment, a PowerShell integration that announces commands (OSC 6973, read by `registry.ts`) and a `claude`
function that registers the app's hooks. A hook call is the executable itself (`agent-hook`), which leaves a
small event file; a thread reads them and emits `agent-event`. The state is in `jobStatus.ts` (pure rules) and
`jobStatus.store.ts`; `jobWatch.ts` clears what was seen and notifies.

## Persistence

Sessions, workspaces and repo presets are versioned JSON files in the app data directory, with a
`schemaVersion` and a migration step per bump. Worktrees are _not_ persisted; they are derived.

## Terminals: what the skeleton already proved

- `portable-pty` on Windows (ConPTY) works with `powershell.exe`; each terminal has a reader thread
  that forwards output as `pty-data` events, and output is decoded without splitting multi-byte characters.
- **ConPTY asks the terminal for the cursor position (`ESC[6n`) and waits for the answer before it
  prints.** xterm.js answers by itself in the app; a test without a terminal emulator has to answer
  it by hand (see `src-tauri/src/pty/mod.rs`).
- Git worktree primitives are tested against real temporary repos: two branches from the same base
  open at once, the same branch refused in two worktrees, a dirty folder refused on remove, a WIP
  commit making it removable, and the folder reopened at the same path.

## Technical risks: results of the first spike

Details and numbers in [docs/spikes/2026-12-technical-risks.md](spikes/2026-12-technical-risks.md).

1. **Restoring `claude` conversations**: resolved. `claude --resume <id>` works from any directory, so the
   app picks the id with `--session-id` and resumes by it ([ADR 0007](adr/0007-restore-by-session-id.md)).
   The interactive TUI was not driven; add a test that detects a Claude Code update breaking this.
2. **Memory**: ~190 MB fixed + ~55 MB per terminal (10 idle terminals: ~760 MB private). Sustained heavy
   output on 10 terminals is CPU-bound (~3 cores in WebView2). Not a blocker; see the spike for mitigations.
   The spike also found and fixed a startup race that left 4 of 5 shells blocked (`pty.ts` now subscribes first).
3. **Removing a folder in use**: git half-removes it (unregisters, then fails with "Permission denied").
   Kill the session's whole process tree, wait for exit, then remove; retry on "Permission denied".
   Processes spawned by the shell (dev servers) still need a job object: open until Save is built.
4. **Gitignored files** are deleted **silently** by `git worktree remove`. Resolved in the Rust layer
   ([ADR 0008](adr/0008-ignored-files-and-preparation-command.md)): the guarded remove refuses until the user
   accepts the listed loss, and a per-repo preparation command restores `.env` and dependencies on Resume.
   The Save dialog and the preset field still have to be built.
