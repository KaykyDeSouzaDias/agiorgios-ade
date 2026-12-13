# Agiorgios — Documentation Index

Agiorgios is a Tauri 2 desktop app (React + TypeScript + Tailwind + Radix UI + Zustand) that runs
real terminals grouped into persistent sessions. A session is a branch plus its agent conversations;
the worktree behind it is disposable. Named after Agios Georgios.

This file is the entry point; each topic below is its own file so no single doc grows too large.
Claude Code pulls all of them in automatically via the `@` imports below. The domain language lives
in `CONTEXT-MAP.md` at the repo root and in `docs/contexts/*/CONTEXT.md`; decisions live in `docs/adr/`. The one-time GitHub repository setup (branch ruleset, security features) is in `docs/github-setup.md`, which is not imported because agents do not need it.

@product-overview.md
@architecture.md
@conventions.md
@design-system.md
@testing.md
@pull-requests.md
@open-source.md
@releasing.md
