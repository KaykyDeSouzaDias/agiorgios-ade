<a id="readme-top"></a>

<div align="center">
  <img src="docs/assets/icon.png" alt="Agiorgios" width="128" />

  <h1>Agiorgios</h1>

  <p>
    <b>A lightweight terminal multiplexer for people who run several coding agents.</b>
    <br />
    Claude Code, Codex and plain shells side by side, one git worktree per branch, in a local-first desktop app.
  </p>

  <p>
    <a href="https://github.com/KaykyDeSouzaDias/agiorgios-ade/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/KaykyDeSouzaDias/agiorgios-ade?style=flat-square" /></a>
    <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/KaykyDeSouzaDias/agiorgios-ade?style=flat-square" /></a>
    <img alt="Platform: Windows" src="https://img.shields.io/badge/platform-Windows-4493F8?style=flat-square" />
    <a href="https://github.com/KaykyDeSouzaDias/agiorgios-ade/issues"><img alt="Open issues" src="https://img.shields.io/github/issues/KaykyDeSouzaDias/agiorgios-ade?style=flat-square" /></a>
    <a href="https://github.com/KaykyDeSouzaDias/agiorgios-ade/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/KaykyDeSouzaDias/agiorgios-ade?style=flat-square" /></a>
  </p>

  <p>
    <a href="https://github.com/KaykyDeSouzaDias/agiorgios-ade/releases/latest">Download</a>
    ·
    <a href="https://github.com/KaykyDeSouzaDias/agiorgios-ade/issues/new?labels=bug">Report a bug</a>
    ·
    <a href="https://github.com/KaykyDeSouzaDias/agiorgios-ade/issues/new?labels=enhancement">Request a feature</a>
    ·
    <a href="SECURITY.md">Security</a>
    ·
    <a href="#contributing">Contribute</a>
  </p>

  <p>
    <b>Author:</b> <a href="https://github.com/KaykyDeSouzaDias">Kayky de Souza Dias</a>
  </p>
</div>

> [!IMPORTANT]
> Agiorgios is an early release (`0.x`). The core flow works and is covered by tests, but expect rough
> edges. Windows is the only platform with an installer today.

<!-- Hero screenshot or GIF goes here: ![Agiorgios](docs/assets/hero.png) -->

## What Agiorgios is

One agent in one terminal is easy. Three agents across two repos, each on its own branch, is the real
job, and that is where terminal tabs stop working: you lose track of which agent is on which branch, a
checkout in the wrong folder breaks someone else's work, and closing the window loses the conversations.

**Agiorgios organizes that work around sessions.** A _session_ is a branch plus its agent
conversations. The folder behind it (a git _worktree_) exists only while you work and is removed when
you save the session, so a repo can have as many parallel branches as you like without a pile of
checkouts on disk. Saving keeps the branch, a WIP commit and the Claude Code conversation ids;
resuming recreates the folder in the same place and reopens every terminal.

The name comes from Agios Georgios (Saint George), who also guards the home screen.

## Supported platforms

|              | Windows                                                                             | macOS   | Linux   |
| ------------ | ----------------------------------------------------------------------------------- | ------- | ------- |
| **Status**   | Available                                                                           | Planned | Planned |
| **Download** | [Latest release](https://github.com/KaykyDeSouzaDias/agiorgios-ade/releases/latest) | not yet | not yet |
| **Package**  | per-user NSIS installer (`.exe`), no administrator needed                           | -       | -       |

Windows 10 or 11 on x64, with [Git](https://git-scm.com) on the `PATH`.
[Claude Code](https://docs.anthropic.com/claude/docs/claude-code) is optional: every session also opens
a plain shell.

## Features

**Sessions that outlive their folder**

- Create a session from a new branch or an existing one. The base branch is pulled with `--ff-only`,
  then `git worktree add` opens an isolated folder. Two branches of the same repo run at once.
- **Save** makes a `wip:` commit if there are uncommitted changes, closes the terminals and removes the
  worktree. **Resume** recreates it at the same path, runs your preparation command and reopens the
  terminals in the arrangement you left.
- Git-ignored files are deleted with the folder, so Save lists them and asks first; a per-repo
  preparation command (copy `.env`, install dependencies) brings them back on resume.

**Real terminals, many at once**

- Every pane is a real PTY (`portable-pty`, ConPTY on Windows) rendered with `xterm.js`.
- Claude Code starts with `claude --session-id <uuid>` and comes back with `claude --resume <uuid>`.
  A dedicated git shell sits beside it: the app never merges or pushes for you.
- Dock, drag and resize the panes of a session. The **All** tab shows every running terminal of every
  active session in one mosaic.
- The status bar shows the terminal count and the memory used by the app and every process below it.

**See what the agent changed**

- A live, read-only diff of the uncommitted changes (A/M/D/R, +/- counts, hunks), and an
  "Open in VS Code" shortcut that only opens folders the app created.

**Workspaces and housekeeping**

- Separate areas (work, personal, freelance), each with its own repository presets and a rule for
  what agents may do (careful: no push or PR; free: push and PR allowed).
- **Folder cleanup**: a table of every active worktree with its size, state, push status and idle time;
  it pre-selects what is clean, pushed and idle, and saves them in one go.
- Opt-in updates: the app contacts GitHub only when you click **Check for updates**, and installs only a
  signature-checked installer.

<!-- Screenshots go here, one per feature: session screen, new session, diff, cleanup, mosaic. -->

## Philosophy

- **Sessions persist, worktrees don't.** The branch and the conversation are what matter; the folder is
  a cache you can rebuild ([ADR 0003](docs/adr/0003-session-persists-worktree-disposable.md)).
- **Manual git.** The app never merges or pushes on its own. You decide what leaves your machine.
- **Local-first.** No account, no server, no telemetry. State is plain JSON in the app data folder and
  stores references only: no transcripts, no file contents. The one network feature is the update
  check, and it only runs when you click it ([ADR 0016](docs/adr/0016-opt-in-updater.md)).
- **Windows first.** ConPTY, Windows paths, file locking and long paths are the default case, not an
  afterthought.
- **Small on purpose.** A focused core over a maximal IDE: cards, kanban and integrations wait until the
  basics are solid ([ADR 0004](docs/adr/0004-mvp-scope-no-cards.md)).
- **Quality you can verify.** Every pull request must pass 11 local gates, with zero tolerance
  ([ADR 0006](docs/adr/0006-local-quality-gates.md)):

  | Gate                       | Checks                                                         |
  | -------------------------- | -------------------------------------------------------------- |
  | Type Safety                | `tsc --noEmit`, strict                                         |
  | Code Style                 | Prettier, ESLint, `cargo fmt`, `cargo clippy -D warnings`      |
  | Lockfile Integrity         | `pnpm-lock.yaml` and `Cargo.lock` match their manifests        |
  | Focused/Skipped Tests      | no `.only` or `.skip`                                          |
  | Commit Messages            | Conventional Commits and DCO sign-off                          |
  | Code Complexity            | cognitive complexity per function                              |
  | Duplicated Code            | 0% duplication                                                 |
  | Dead Code                  | unused files, exports and dependencies                         |
  | Security: Dependency Audit | `pnpm audit` and `cargo audit`                                 |
  | Build                      | frontend and Rust build with no warnings                       |
  | Testing                    | all tests against real temporary git repos, 80% coverage floor |

## Inspired by

Agiorgios sits in the same space as two projects worth knowing:

- [**Alethe**](https://github.com/Kc1t/alethe-agents) by Kauã Miguel (AGPL-3.0): a multi-agent coding
  workspace.
- [**Orca**](https://github.com/stablyai/orca) by Stably (MIT): agent work organized in parallel
  worktrees.

They are references for the idea only. **No code was copied from either**: this is a clean-room
implementation ([ADR 0005](docs/adr/0005-clean-room-no-agpl-code.md)).

Built with [Tauri 2](https://tauri.app) (Rust, WebView2), React, TypeScript, Tailwind CSS, Radix UI,
Zustand, [xterm.js](https://xtermjs.org), [dockview](https://dockview.dev) and `portable-pty`.

## Install

Download `Agiorgios_<version>_x64-setup.exe` from the
[latest release](https://github.com/KaykyDeSouzaDias/agiorgios-ade/releases/latest) and run it.

> [!WARNING]
> The installer is **not code-signed yet**, so SmartScreen shows "Windows protected your PC": choose
> "More info", then "Run anyway". Verify the download first: compare
> `Get-FileHash .\Agiorgios_<version>_x64-setup.exe -Algorithm SHA256` with `SHA256SUMS.txt` from the
> same release. Code signing is on the [roadmap](#roadmap).

Updates are never automatic: click **Check for updates** in the status bar. Installing closes the app
and its terminals, so save your sessions first. Uninstalling removes the app; your sessions and
workspaces stay in the app data folder. Details in [docs/releasing.md](docs/releasing.md).

## Roadmap

The detailed list lives in [ROADMAP.md](ROADMAP.md). Dates are not promised.

- [x] Workspaces and repository presets
- [x] New, save and resume sessions on disposable worktrees
- [x] Claude Code and shell terminals, docking and per-session layout
- [x] Read-only live diff, folder cleanup, mosaic of all terminals
- [x] Windows installer (NSIS) and an opt-in updater
- [x] English UI, with pt-BR as a translation
- [ ] Windows code signing
- [ ] More languages
- [ ] macOS and Linux builds
- [ ] `CHANGELOG.md` generated from Conventional Commits
- [ ] Post-MVP: cards and kanban, branch-vs-base and per-commit diffs, GitHub integration, an in-app code viewer

## Development

Requirements: [Node.js](https://nodejs.org) 22+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs)
(stable), Git, and on Windows the
[WebView2 runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (already present on
Windows 11) plus the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```bash
pnpm install
pnpm tauri dev      # run the desktop app
pnpm test           # unit tests (Vitest)
pnpm test:rust      # Rust tests (real temporary git repos, real PTYs)
pnpm gates          # every quality gate, the same ones a PR must pass
```

Quality gates run **on your machine**, not in CI: see [docs/testing.md](docs/testing.md). A git
`pre-push` hook (installed by `pnpm install`) runs every gate when you push a new branch, and the quick
profile on later pushes. Read more: [product overview](docs/product-overview.md) ·
[architecture](docs/architecture.md) · [context map](CONTEXT-MAP.md) · [decisions](docs/adr).

## Contributing

Contributions are welcome, and so is "not now" as an answer: read [CONTRIBUTING.md](CONTRIBUTING.md)
and the [roadmap](ROADMAP.md) first. Open an issue before a large change. Commits follow Conventional
Commits with a DCO sign-off (`git commit -s`). By participating you agree to the
[Code of Conduct](CODE_OF_CONDUCT.md). Security issues: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Maintainer: [@KaykyDeSouzaDias](https://github.com/KaykyDeSouzaDias).

<p align="right"><a href="#readme-top">back to top</a></p>
