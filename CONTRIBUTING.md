# Contributing to Agiorgios

Thanks for considering a contribution. This is a small, maintainer-led project: contributions are
welcome, but there is no promised response time, and some ideas will get a polite "not now".

## Before you start

1. Read the [product overview](docs/product-overview.md) and the [roadmap](ROADMAP.md). The MVP
   scope is deliberately small ([ADR 0004](docs/adr/0004-mvp-scope-no-cards.md)).
2. **Open an issue before a large change**, so we can agree on it before you spend time. Small fixes
   and docs can go straight to a PR.
3. Look for issues labeled `good first issue` or `help wanted`.

## Setup

See [Development in the README](README.md#development). The first `pnpm tauri dev` compiles the
Rust side and takes a few minutes.

## Making a change

- Branch from `main`: `feat/<short-name>`, `fix/<short-name>`.
- Follow [docs/conventions.md](docs/conventions.md): small single-purpose files, strict TypeScript,
  no `unwrap()` on user data in Rust, Windows paths first.
- **Tests are required** with every behavior change ([docs/testing.md](docs/testing.md)). Git logic is
  tested against real temporary repositories, not mocks.
- Update the docs and the relevant `docs/contexts/*/CONTEXT.md` when behavior or language changes.
  Changes to the session model or the git flow need an ADR in `docs/adr/`.

## Quality gates (run on your machine)

This project does not use CI minutes: the gates run locally. A git `pre-push` hook (installed by
`pnpm install`) runs all of them when you push a **new branch**, so it is checked before it reaches
GitHub, and only the quick profile when you push more commits to an existing branch. Merging requires a `local-gates` status that only the maintainer can publish, after running the gates on your branch (`pnpm gates:approve`); skipping the hook does not get a PR merged.

```bash
pnpm gates          # full profile: all gates (the pre-push hook runs this for a new branch)
pnpm gates:quick    # cheaper profile (the pre-push hook runs this for an existing branch)
```

A PR is not ready until `pnpm gates` is green. If a gate is wrong or blocks a legitimate change, say
so in the PR; do not weaken a limit in `scripts/gates/policy.ts` without discussing it.

## Commits and sign-off

- [Conventional Commits](https://www.conventionalcommits.org), in English: `feat(sessions): add save action`.
- **Every commit is signed off** (Developer Certificate of Origin, <https://developercertificate.org>):
  `git commit -s`. It certifies that you wrote the code or have the right to submit it under the MIT
  license. The commit-messages gate checks for it.

## Licensing rules

- Contributions are accepted under the [MIT license](LICENSE).
- **Do not copy code from projects with incompatible licenses.** In particular, Alethe is AGPL: no
  code, assets or text from it may be pasted or ported, by hand or by an AI assistant
  ([ADR 0005](docs/adr/0005-clean-room-no-agpl-code.md)).
- AI-assisted contributions are fine if you understand and can defend every line.

## Pull requests

Use the PR template. Keep one concern per PR. Details: [docs/pull-requests.md](docs/pull-requests.md).
