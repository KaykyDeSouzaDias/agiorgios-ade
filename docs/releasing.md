# Releasing (Windows)

Decisions: [ADR 0015](adr/0015-windows-release-nsis-local-build.md) (installer and release workflow) and
[ADR 0016](adr/0016-opt-in-updater.md) (in-app updates). A pushed `v*` tag makes GitHub Actions validate,
build and sign the installer and attach it to a **draft** release; the maintainer publishes it.

## One-time setup

1. Generate the updater key pair on your machine (never commit it):
   `pnpm tauri signer generate -w %USERPROFILE%\.tauri\agiorgios.key`. Pick a password.
2. Put the **public** key (`agiorgios.key.pub`) in `src-tauri/tauri.conf.json`, `plugins.updater.pubkey`.
3. Add two repository secrets (Settings → Secrets and variables → Actions):
   `TAURI_SIGNING_PRIVATE_KEY` (the whole content of `agiorgios.key`) and
   `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
4. Back the private key and its password up offline (password manager plus a USB stick). If they are
   lost, installed copies can never update again.
5. Enable Actions with the restrictions in [github-setup.md](github-setup.md).

## Cut a release

1. Bump the version in **all three** files: `package.json`, `src-tauri/Cargo.toml` (then refresh
   `Cargo.lock` with `cargo check --manifest-path src-tauri/Cargo.toml`) and `src-tauri/tauri.conf.json`.
   `pnpm release` fails when they disagree.
2. Merge that change to `main` through a PR (`pnpm pr`), then update your local `main`.
3. Run the full gates on a clean tree: `pnpm gates`.
4. Tag and push: `git tag -a v0.1.0 -m "Agiorgios 0.1.0"` and `git push origin v0.1.0`.
5. The `release` workflow checks the tag is on `main`, runs typecheck, lint and tests, builds and signs
   with the secrets, and creates a draft release with `Agiorgios_<version>_x64-setup.exe`,
   `SHA256SUMS.txt` and `latest.json`.
6. Download the installer from the draft and smoke-test it on a machine or VM without the dev toolchain:
   install, create a workspace and a session, open the terminals, save and resume, uninstall.
7. Edit the notes (they start from the commit titles since the previous tag) and **Publish**. Do not
   mark it as a pre-release: the updater endpoint (`releases/latest/download/latest.json`) ignores
   pre-releases and drafts.
8. To test the updater, install the previous version and click "Verificar atualizações".

`pnpm release v0.1.0` does the same build on your machine (set `TAURI_SIGNING_PRIVATE_KEY_PATH` and
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD` first) and writes the files to `src-tauri/target/release/bundle/nsis/`.
Use it to debug the build; the draft that users get should come from the workflow.

## What users see

- A per-user installer (no administrator prompt), Start menu folder "Agiorgios", Portuguese (Brazil)
  or English chosen from the system language.
- **SmartScreen warns** ("Windows protected your PC") because the installer is not code-signed: "More
  info", then "Run anyway". Users can verify the download with
  `Get-FileHash .\Agiorgios_<version>_x64-setup.exe -Algorithm SHA256` against `SHA256SUMS.txt`.
- Updates happen only when the user clicks "Verificar atualizações" in the status bar; installing closes
  the app and its terminals, so the dialog asks first.
- Uninstall removes the app; sessions and workspaces stay in the app data directory.

## Not done yet

Windows code signing, `CHANGELOG.md`, macOS and Linux bundles.
