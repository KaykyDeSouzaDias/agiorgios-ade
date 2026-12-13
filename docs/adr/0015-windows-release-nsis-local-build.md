# 0015: Windows releases are an NSIS installer, built by a tag-triggered workflow into a draft GitHub Release

Status: Accepted
Date: 2026-12-13
Extends: [0006](0006-local-quality-gates.md)

## Context

Version 0.1.0 is the first public release and targets Windows only. The quality gates run locally
([ADR 0006](0006-local-quality-gates.md)) and the repository has had no workflows. A release is different
from a pull request: it must build on a clean machine, so it does not depend on the maintainer's toolchain,
and it needs the updater signing key ([ADR 0016](0016-opt-in-updater.md)), which belongs in a CI secret and
not on a laptop. There is no Windows code-signing certificate yet.

## Decision

1. **One bundle target: NSIS** (`bundle.targets: ["nsis"]`). A single `Agiorgios_<version>_x64-setup.exe`
   is simpler to explain than an extra MSI, and it can install per user.
2. **Per-user install** (`installMode: currentUser`): no administrator prompt. The app only touches the
   user's own repos and app-data folder.
3. **WebView2 through the Evergreen bootstrapper**, silent. Windows 11 already has the runtime; the
   installer downloads it only when it is missing.
4. **A release workflow** (`.github/workflows/release.yml`) is the only workflow. It runs on a pushed
   `v*` tag, refuses a commit that is not on `main`, runs typecheck, lint and the TS and Rust tests on
   `windows-latest`, builds with `pnpm release`, and uploads the installer, `SHA256SUMS.txt` and the
   updater's `latest.json` to a **draft** release. The maintainer reviews it and publishes. The workflow
   has `contents: write` only, takes no input from forks, and pins every action by commit SHA. The gates
   stay local; the workflow does not replace them.
5. **`pnpm release`** (`scripts/release/release.ts`) refuses to build when `package.json`, `Cargo.toml`
   and `tauri.conf.json` disagree on the version, when the tag does not match, or when no updater signing
   key is in the environment. It also runs on the maintainer's machine for a dry run.
6. **Unsigned installer, with checksums.** Windows SmartScreen will warn. The README documents the warning
   and every release carries `SHA256SUMS.txt`. Buying a code-signing certificate is a later decision.
7. **A production CSP** replaces `csp: null`: scripts only from the app, no remote origins, `ipc:` for
   Tauri commands. `style-src` keeps `'unsafe-inline'` because xterm.js and dockview set inline styles.
8. **A published, non-prerelease release is the "latest" one.** The updater endpoint is
   `releases/latest/download/latest.json`, which GitHub does not resolve for prereleases or drafts.

## Consequences

- The `local-gates` policy of ADR 0006 is unchanged for pull requests. Actions must be enabled in the
  repository settings, with the restrictions in [github-setup.md](../github-setup.md).
- The signing key is a repository secret: whoever can push a tag to `main`'s history can have a release
  signed. Tag creation is restricted by the ruleset to the maintainer.
- Users see a SmartScreen warning until a certificate exists; the checksum is the integrity check.
- macOS and Linux bundles need their own decision when those platforms start.
