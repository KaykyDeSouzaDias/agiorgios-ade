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

</div>

> [!IMPORTANT]
> Agiorgios is an early release (`0.x`). The core flow works and is covered by tests, but expect rough
> edges. Windows is the only platform with an installer today.

<p align="center">
  <img src="docs/assets/screenshots/session-lifecycle.gif" alt="Creating a session, working in it, saving it and resuming another one" width="900" />
</p>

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

<table>
<tr>
<td width="50%" valign="middle">

### Sessions

Open a branch as a session: the base is pulled with `--ff-only` and an isolated git worktree opens next to your repo, with the ignored files you choose (`.env`). Two branches run at once.

[Details →](docs/features/sessions.md)

</td>
<td width="50%">
  <a href="docs/features/sessions.md"><img src="docs/assets/features/sessions.gif" alt="Sessions" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Save and Resume

Save a session to free the disk and keep the work: a WIP commit, the conversation ids and the terminal layout. Creating and saving run in a background queue, so you keep working while a bell shows the progress. Resume rebuilds everything in the same place.

[Details →](docs/features/save-resume.md)

</td>
<td width="50%">
  <a href="docs/features/save-resume.md"><img src="docs/assets/features/save-resume.gif" alt="Save and Resume" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Real terminals

Every pane is a real PTY. Claude Code and a git shell open together; add more terminals, drag them, resize them.

[Details →](docs/features/terminals.md)

</td>
<td width="50%">
  <a href="docs/features/terminals.md"><img src="docs/assets/features/terminals.gif" alt="Real terminals" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### All terminals (mosaic)

One tab shows every running terminal of every active session, so you can watch several agents at once.

[Details →](docs/features/mosaic.md)

</td>
<td width="50%">
  <a href="docs/features/mosaic.md"><img src="docs/assets/features/mosaic.gif" alt="All terminals (mosaic)" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Review changes

A live, read-only diff of what the agent changed, next to the terminals. Open the folder in VS Code when you want to edit.

[Details →](docs/features/review.md)

</td>
<td width="50%">
  <a href="docs/features/review.md"><img src="docs/assets/features/review.gif" alt="Review changes" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Workspaces

Separate areas (work, personal, freelance) with their own repository presets and a rule for what agents may do.

[Details →](docs/features/workspaces.md)

</td>
<td width="50%">
  <a href="docs/features/workspaces.md"><img src="docs/assets/features/workspaces.gif" alt="Workspaces" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Conversations

Talk to Claude Code in a plain folder, with no git and no workspace. If the folder becomes a repository, move it into a session and its changes, terminals and conversations come along.

[Details →](docs/features/conversations.md)

</td>
<td width="50%">
  <a href="docs/features/conversations.md"><img src="docs/assets/features/conversations.gif" alt="Conversations" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Folder cleanup

See every active worktree with its size, state and idle time, and send the stale ones to the queue in a single step.

[Details →](docs/features/cleanup.md)

</td>
<td width="50%">
  <a href="docs/features/cleanup.md"><img src="docs/assets/features/cleanup.gif" alt="Folder cleanup" width="100%" /></a>
</td>
</tr>
<tr>
<td width="50%" valign="middle">

### Insights

Each workspace page shows finished sessions, time in agents and waiting for you, local commits, Claude Code tokens and disk used. Computed on your machine.

[Details →](docs/features/insights.md)

</td>
<td width="50%">
  <a href="docs/features/insights.md"><img src="docs/assets/features/insights.gif" alt="Insights" width="100%" /></a>
</td>
</tr>
</table>

**Also in the box:**

- **[Job status](docs/features/job-status.md)**: every session says whether its agent is working, needs you, finished or failed, and Windows notifies you about what you are not looking at ([ADR 0018](docs/adr/0018-job-status-from-hooks.md)).
- **Opt-in updates**: the app contacts GitHub only when you click **Check for updates**, and installs only a signature-checked installer ([ADR 0016](docs/adr/0016-opt-in-updater.md)).
- **Local-first**: no account, no server, no telemetry; state is plain JSON with references only.
- **English UI**, with pt-BR as a full translation and more languages planned.
- **Per-user installer**: no administrator prompt; sessions survive an uninstall.

<sub>Screenshots and GIFs use sample data.</sub>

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
and its terminals, so save your sessions first (the app also asks before quitting while sessions are still being created or saved). Uninstalling removes the app; your sessions and
workspaces stay in the app data folder. Details in [docs/releasing.md](docs/releasing.md).

## Roadmap

Dates are not promised, and the order of the next items is a suggestion: effort and dependencies decide it
as much as wishes do. The [roadmap](ROADMAP.md) explains why.

**Shipped**

| Area         | What exists today                                                           |
| ------------ | --------------------------------------------------------------------------- |
| Sessions     | New, save and resume on disposable git worktrees, with WIP commits          |
| Terminals    | Real PTYs, Claude Code with `--resume`, git shell, docking, saved layout    |
| Review       | Live read-only diff, "Open in VS Code"                                      |
| Job status   | Working, needs you, finished or failed on every session, with notifications |
| Insights     | Finished sessions, time in agents, commits, tokens and disk per workspace   |
| Workspaces   | Repository presets, agent rule, preparation command                         |
| Housekeeping | Folder cleanup, mosaic of all terminals, memory in the status bar           |
| Distribution | Windows installer (NSIS), opt-in signed updater                             |
| Language     | English UI, with pt-BR as a full translation                                |
| Engineering  | 11 local quality gates, tests against real git repositories                 |

**Next**

| #   | Item                                 | Effort       | Why this place                                                                       |
| --- | ------------------------------------ | ------------ | ------------------------------------------------------------------------------------ |
| 1   | Custom agents                        | Medium       | A registry (command, arguments, resume rule) instead of hardcoded agents             |
| 2   | More languages and a language picker | Small        | The typed dictionaries are ready; it is mostly translation work                      |
| 3   | Codex integration                    | Medium       | Same flow as Claude Code: spawn, find the conversation, resume, report status        |
| 4   | Kanban board with agents on cards    | Large        | Needs an ADR (it reverses [ADR 0004](docs/adr/0004-mvp-scope-no-cards.md)), and 1    |
| 5   | Orchestration of agents in the app   | Extra large  | A lead agent delegating to workers; needs 1 and 4                                    |
| 6   | Whiteboard for planning              | Large        | Independent of the rest, so it can wait                                              |
| 7   | macOS and Linux builds               | Medium/Large | The PTY layer is portable; the work is CI, shells, paths and signing. Last by choice |

**Also on the list:** Windows code signing, pull request and CI status per session, session notes, a command palette, WSL terminals, and a `CHANGELOG.md` generated from Conventional
Commits.

Ideas are welcome as issues labeled `post-mvp`.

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

## Community & Support

- **Request a Feature**: [open a new issue](https://github.com/KaykyDeSouzaDias/agiorgios-ade/issues/new?template=feature.yml) and tell us what you need.
- **Privacy**: Agiorgios has no account and collects no telemetry. The only network call is the update check you start yourself ([ADR 0016](docs/adr/0016-opt-in-updater.md)).
- **Show Support**: [Star this repo](https://github.com/KaykyDeSouzaDias/agiorgios-ade) to follow along with the ships.

## Contributing

Want to contribute or run locally? See our [CONTRIBUTING.md](CONTRIBUTING.md) guide.

### Contributors

<a href="https://github.com/KaykyDeSouzaDias/agiorgios-ade/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=KaykyDeSouzaDias/agiorgios-ade" alt="Contributors" />
</a>

## License

Agiorgios is free and open source under the [MIT License](LICENSE).

<p align="right"><a href="#readme-top">back to top</a></p>
