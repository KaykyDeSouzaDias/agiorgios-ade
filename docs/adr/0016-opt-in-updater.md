# 0016: In-app updates are user-triggered and signed, and come only from GitHub Releases

Status: Accepted
Date: 2026-12-13
Extends: [0015](0015-windows-release-nsis-local-build.md)

## Context

The product is local-first with no telemetry, and `conventions.md` requires an ADR and opt-in for any
network feature. Users still need a way to get fixes without watching the Releases page. An update
channel is also a supply-chain risk: whoever controls it can run code on every installed machine.

## Decision

1. **The app never checks by itself.** There is no startup or background check. The status bar has one
   button, "Verificar atualizações". Only a click makes the request.
2. **One fixed endpoint**: `https://github.com/KaykyDeSouzaDias/agiorgios-ade/releases/latest/download/latest.json`,
   set in `tauri.conf.json`. The frontend cannot choose a URL (`src/lib/updater.ts` only calls `check()`).
   The request carries no identifier beyond what HTTP itself sends.
3. **Updates are signed.** Tauri verifies the installer against the public key in `tauri.conf.json`
   before running it; an installer that does not match is rejected. The private key lives only in the
   repository secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, plus an offline
   backup of the maintainer. It is never in the repository.
4. **Installing asks first.** On Windows the installer closes the app, which kills every terminal, so the
   dialog says so and names the version before anything is downloaded.
5. **Capabilities are minimal**: `updater:allow-check` and `updater:allow-download-and-install`. No
   process plugin: the Windows installer restarts the app itself (`installMode: passive`).

## Consequences

- Losing the private key means installed copies can never update again; users must reinstall by hand.
  Changing the key is a breaking change for the same reason.
- The signature does not remove the SmartScreen warning: that needs a Windows code-signing certificate.
- Users who never click the button never talk to the network, as before.
