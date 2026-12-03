# Security Policy

Agiorgios runs terminals and drives `git` on your machine, so security reports are taken seriously.

## Supported versions

The project is pre-alpha. Only the latest release (and `main`) receives security fixes.

## Reporting a vulnerability

**Do not open a public issue.** Report it privately through GitHub:
<https://github.com/KaykyDeSouzaDias/agiorgios-ade/security/advisories/new>

Please include what you found, how to reproduce it, and the impact. You can expect an
acknowledgement, but this is a small project with no guaranteed response time.

## Scope

In scope: the desktop app, the Tauri commands in `src-tauri/`, the update/release pipeline, and the
repository's tooling. Particularly interesting: anything that lets the web view run commands or read
files outside what `src-tauri/src/commands.rs` exposes, command injection through repo/branch names,
and path traversal in worktree locations.

Out of scope: issues that need an attacker who already controls your machine or your repositories.
