# Architecture

## Stack

- **Tauri 2** — Rust backend, WebView2 on Windows. Anything that touches the OS lives in Rust.
- **React + TypeScript** (strict) — UI only; talks to Rust through typed Tauri commands/events.
- **Tailwind CSS + shadcn/ui** — styling and components.
- **Zustand** — client state, one store slice per context (see [[conventions]]).
- **xterm.js** — terminal rendering. **`portable-pty`** (ConPTY on Windows) — the real PTYs, in Rust.
- **CodeMirror 6** — only when a code viewer is added (post-MVP), loaded on demand.
- **pnpm** package manager (pinned in `package.json`), **Vite** bundler. See [ADR 0001](adr/0001-stack.md).

## Directory layout (target)

```
src/                    # React app
  features/<context>/   # one folder per context in CONTEXT-MAP.md (components, store slice, hooks)
  components/ui/        # shadcn/ui primitives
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
- Git is driven through the **git CLI**, not a library: behavior must match what the user sees in
  their own terminal. Every call is argument-array based (no shell string interpolation).
- Persisted state stores **references only** (session metadata, conversation ids), never transcripts or file contents.
- The worktree path is deterministic: `<root>\wt\<workspace>\<repo>-<branch>`. Same session, same folder.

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

## Open technical risks (first milestone)

1. **`claude --resume` after recreating the worktree at the same path** — Claude Code keys its history
   by working directory. Must be confirmed with a real spike; if it fails, the session model needs another way to restore conversations.
2. **Memory** with 1, 5 and 10 real ConPTY terminals.
3. **Removing a folder in use on Windows** — terminals/processes must be closed before `git worktree remove`.
4. **Gitignored files** (`.env`, `node_modules`) are lost with the worktree; a per-repo preparation script is likely needed on resume.
