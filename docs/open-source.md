# Running this as an open-source project

MIT means anyone may use, fork and even sell the code. "Protecting" the project therefore means
protecting its **integrity** (what lands in `main`, what users download) and its **scope**, not exclusivity.

## Repo files (checklist)

- [x] `LICENSE` (MIT)
- [x] `README.md` — what it is, install, status ("pre-alpha"), link to the prototype (screenshot/GIF still missing)
- [x] `CONTRIBUTING.md` — setup, how to run tests, commit/PR rules, how to pick an issue
- [x] `CODE_OF_CONDUCT.md` — Contributor Covenant
- [x] `SECURITY.md` — private vulnerability reporting (GitHub Security Advisories), supported versions
- [x] `.github/` — issue forms (bug, feature), PR template, `CODEOWNERS`, Dependabot config
- [x] `ROADMAP.md` — MVP scope and the post-MVP list from `CONTEXT-MAP.md`
- [ ] `CHANGELOG.md` — generated from Conventional Commits when the first release is cut

## Protecting `main`

- Branch protection / ruleset: PR required, linear history, no force-push, no deletion. Step by step in [github-setup.md](github-setup.md). The one required status check, `local-gates`, is published by the maintainer with `pnpm gates:approve <n>` after running the gates locally on the PR head ([ADR 0006](adr/0006-local-quality-gates.md)); nobody without write access can publish it, so `--no-verify` on a contributor's machine cannot get a PR merged.
- `CODEOWNERS` for `src-tauri/` (the OS-facing surface), `.github/`, `docs/adr/` and release files.
- 2FA on every maintainer account. No long-lived personal tokens in CI.
- GitHub Actions stays disabled while there are no workflows. If one is added later: forks get **no secrets**, never use `pull_request_target` with checked-out PR code, and require approval for first-time contributors.
- Dependabot keeps `pnpm`/`cargo` dependencies current (it opens PRs; it does not use Actions minutes). Pin any future third-party Action by commit SHA.
- Commit lockfiles (`pnpm-lock.yaml`, `Cargo.lock`); the Lockfile gate checks they match the manifests.
- Supply chain: `cargo audit` and `pnpm audit` in the Security gate; review new dependencies in PRs (a desktop app that runs terminals is a high-value target).
- Secret scanning + push protection enabled on GitHub (free for public repos).

## Protecting what users download

- Releases come from a tagged commit with a documented procedure. Without CI the build is done on a clean machine and the checksums are published; a release workflow is the better long-term answer.
- The Tauri updater signing **private key** is the crown jewel: keep it out of the repository, in a password manager plus an offline backup (and as a repository secret if a release workflow is added); losing or leaking it is a project-ending event.
- Windows code signing (to avoid SmartScreen warnings) is a cost to plan for; until then, document the warning and publish checksums.
- The name "Agiorgios" is not protected by MIT. If it matters later, write a short name/logo usage policy.

## Contributions and licensing

- Inbound = outbound: contributions are accepted under MIT. The project uses a **DCO** (`Signed-off-by`, `git commit -s`, checked by the Commit Messages gate) rather than a CLA: lighter, standard, no paperwork.
- **No code from incompatible licenses.** Alethe is AGPL: nobody (including agents) may paste or port its code. The PR checklist asks for this explicitly ([ADR 0005](adr/0005-clean-room-no-agpl-code.md)).
- AI-assisted contributions are fine if the author understands and can defend every line, and the license rule above holds.

## Keeping scope under control

- The MVP scope and the post-MVP list are written down; "not now" is a valid, polite answer. Point to `ROADMAP.md` and the ADR.
- Accept features that fit the contexts in `CONTEXT-MAP.md`; propose new contexts via an issue + ADR before code.
- Label issues early: `needs-triage`, `good first issue`, `help wanted`, `wontfix`, `post-mvp`.

## Maintainer reality check

- Expect few outside contributors at first. Quality of README, setup and first issues matters more than rules.
- You do not owe anyone support, a timeline or a merge. State response expectations in `CONTRIBUTING.md`.
- Keep `main` releasable; cut small releases (`0.x`, semver) often.
