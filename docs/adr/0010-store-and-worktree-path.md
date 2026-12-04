# 0010: Store layout and the deterministic worktree path

Status: Accepted
Date: 2026-12-03

## Context

Workspaces, sessions and repo presets must survive restarts, and a session's worktree must always come
back at the same folder ([ADR 0003](0003-session-persists-worktree-disposable.md)) even though a
workspace can be renamed and branch names contain characters Windows forbids (`feature/x`).

## Decision

1. **One versioned file**: `store.json` in the app data directory, `{ schemaVersion, workspaces, sessions }`,
   written atomically (temp file, flush, rename; retried briefly on Windows). Every operation loads,
   changes and rewrites it; there is no in-memory cache. References only, never transcripts.
2. **Corrupt files** are renamed to `store.json.<unix_ms>.bak` and reported once as a typed `corrupt` error;
   the next load starts empty. A file from a newer app (`unsupportedVersion`) is left untouched.
3. **Worktree path** is `<root>\wt\<workspace-slug>\<repo>-<branch>`:
   - `<workspace-slug>` is the immutable `Workspace.slug`: lowercase, sanitized, unique among workspaces,
     set at creation and never changed on rename, so "the path never changes" holds.
   - `<root>` is the app data directory. The `%APPDATA%` prefix is long, so the Windows MAX_PATH limit is a
     risk for deep repos; a configurable root is post-MVP.
   - `<repo>` is the last component of the repo path; `<branch>` is sanitized (`/` and other forbidden
     characters become `-`, reserved names like `CON` are prefixed). Because of that, `a/b` and `a-b`
     produce the same folder and are treated as the **same branch**.
4. **One session per branch** is scoped per repo (compared ignoring case and path separator style) and
   applies across workspaces.
5. Branch names are validated (no leading `-`, `..`, whitespace, control characters or `~^:?*[\`).
6. **Schema v1 is synthetic and was never released.** `SCHEMA_VERSION` starts at 2 so the migration
   mechanism (one step per bump, applied to raw JSON) is exercised from the first commit by a fixture.

The git funnel (New, Resume, Save) calls this single path function (`store::paths::worktree_path`, exposed
`pub(crate)`) and nowhere else builds a worktree path.

## Known limitations

- Two app instances writing at once can lose an update (last write wins); the app is single-instance by
  intent, and the in-process mutex only protects one process.
