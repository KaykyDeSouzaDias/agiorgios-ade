# Conventions

## Tests are mandatory

See [[testing]]. No feature, fix or refactor lands without tests in the same change.

## Keep files small and single-purpose

- A component does one thing. If it mixes layout, data access and several pieces of UI, split it.
- Rust modules follow the same rule: `git/`, `pty/`, `store/` do not reach into each other's internals.
- Don't add abstractions or config flags for hypothetical needs. Do keep things small so the code can grow without rewrites.

## UI components

Always build screens from the catalogue in `src/components/ui` (Radix skins, see [[design-system]] and
[ADR 0013](adr/0013-radix-component-catalogue.md)): `Button`, `Card`, `Tag`, `Tabs`, `Input`/`Field`, `Switch`,
`Tooltip`, `DropdownMenu`, `Modal`, `SidebarNavItem`. No hand-styled buttons, menus, dialogs or tabs in features.
Icon-only buttons carry an `aria-label` and a `Tooltip`. Need something new? Extend the catalogue first, with a test.

## TypeScript

- `strict` on; no `any` (use `unknown` and narrow). No non-null `!` without a comment saying why.
- Tauri command calls go through typed wrappers in `src/lib/`; components never call `invoke` directly.
- Prefer plain functions and hooks. Zustand: one slice per context under `src/features/<context>/`,
  selectors for reads, actions for writes; no cross-slice reads inside components other than via selectors.

## Rust

- `cargo fmt` and `cargo clippy -- -D warnings` clean. No `unwrap()` on user-controlled data; return typed errors to the frontend.
- No shell-string commands: always `Command::new("git").args([...])`.

## Language

Code, identifiers, comments, docs, commits, issues and PRs are in **English**. The UI is in
English by default; all user-facing strings live in one place (`src/lib/i18n`: `en.ts` defines the keys, each
other language is a dictionary typed on them, `pt-BR.ts` being the first) so languages can be added.

## Windows first

Treat Windows paths, ConPTY, file locking and CRLF as the default case, not the edge case. Tests that
touch paths must run on Windows CI.

## Local-first

No network calls except the `git` CLI the user already has configured. No telemetry. Any future
network feature is opt-in and needs an ADR.

## Formatting

Prettier (TS/CSS/MD) and `cargo fmt`. Run them before finishing any change; CI fails on unformatted code.
