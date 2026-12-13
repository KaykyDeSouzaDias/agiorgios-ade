# Agiorgios

Open-source, local-first, Windows-first desktop app: a lightweight terminal multiplexer for working
with several coding agents (Claude Code, Codex) and shells at once, across several repos.

> **Status: pre-alpha.** The skeleton runs one real terminal. Sessions, worktrees and the diff panel
> are designed (see the [prototype](docs/design/agiorgios-prototipo.html)) but not built yet.

## The idea

- **Sessions persist, worktrees don't.** A session is a branch plus its agent conversations. The
  folder behind it (a git worktree) is created when you work and removed when you save the session.
- **Two branches of the same repo at once.** Each session has its own folder, so you can work on
  `PROJ-101` and `PROJ-103` side by side. The repo itself stays on its base branch, untouched.
- **Manual git.** The app never merges or pushes for you. Each session has a dedicated git terminal.
- **Local-first.** No account, no server, no telemetry.

Read more: [product overview](docs/product-overview.md) · [architecture](docs/architecture.md) ·
[context map](CONTEXT-MAP.md) · [decisions](docs/adr).

## Stack

Tauri 2 (Rust, WebView2) · React · TypeScript · Tailwind CSS · shadcn/ui · Zustand · xterm.js.

## Install (Windows)

Download `Agiorgios_<version>_x64-setup.exe` from the
[Releases](https://github.com/KaykyDeSouzaDias/agiorgios-ade/releases) page and run it (per-user, no
administrator needed). The installer is **not code-signed yet**, so SmartScreen shows "Windows protected
your PC": choose "More info", then "Run anyway". The app only looks for updates when you click "Verificar atualizações" in the status bar. To verify the download, compare
`Get-FileHash <file> -Algorithm SHA256` with `SHA256SUMS.txt` from the same release. Details in
[docs/releasing.md](docs/releasing.md).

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

Quality gates run **on your machine**, not in CI: see [docs/testing.md](docs/testing.md) and
[ADR 0006](docs/adr/0006-local-quality-gates.md). A git `pre-push` hook (installed by `pnpm install`) runs every gate when you push a new branch, and the quick profile on later pushes, so your branch is ready for a PR.

## Contributing

Contributions are welcome, and so is "not now" as an answer: read [CONTRIBUTING.md](CONTRIBUTING.md)
and the [roadmap](ROADMAP.md) first. By participating you agree to the
[Code of Conduct](CODE_OF_CONDUCT.md). Security issues: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE).
