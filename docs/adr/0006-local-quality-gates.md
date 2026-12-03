# 0006: Quality gates run locally, with zero tolerance

Status: Accepted
Date: 2026-12-01

## Context

The maintainer does not want to depend on GitHub Actions minutes, and the sibling project
(tablecel-dev) already runs its gates locally with good results. GitHub does give free Actions
minutes to **public** repositories, so this is a preference and a simplicity choice rather than a
cost constraint, and it can be revisited.

The catch of local gates in an open-source project: a contributor's machine cannot be forced to run
them (the `pre-push` hook helps, but `--no-verify` or a clone without `pnpm install` skips it). So the merge is gated on the **maintainer's run**: after `gh pr checkout <n>`, `pnpm gates:approve <n>`
runs the full gates on the PR head and publishes a `local-gates` commit status on it. The ruleset of
`main` requires that status, and only people with write access can publish a commit status, so a
contributor cannot forge it. A new commit on the PR drops the old status and needs a new run.
There is still no CI.

## Decision

- Gates live in `scripts/gates/` (TypeScript, run by Node's native type stripping) and share one
  result contract (`result.ts`). **No gate is report-only**: any finding fails; a gate that breaks
  counts as a failure.
- Limits live in `scripts/gates/policy.ts`; tool configs import them, so tool and gate never disagree.
- Two profiles, chosen by the git `pre-push` hook from the refs it receives. Pushing a **new branch**
  (remote sha all zeros) runs `full`, so a branch only reaches GitHub after passing every gate and the
  PR can be opened right away. Pushing more commits to an **existing** branch runs `quick`, so routine
  pushes stay fast; `pnpm pr` always runs `full` before opening or updating a PR. `quick` runs Type Safety, Code Style, Lockfile, Focused/Skipped
  Tests, Commit Messages, Complexity, Duplication and the tests affected by the change. `full`
  (`pnpm gates`, `pnpm pr`) adds Dead Code, Security audit, Build and the whole test suite with the
  80% coverage floor.
- A gate that passed is not rerun while the files it reads are unchanged (content-hash cache). A green
  `full` of the same commit with a clean tree is reused whole.
- `pnpm pr` runs the full profile, pushes, and creates the PR. A Claude Code hook blocks `gh pr create`
  and pushes to a branch with an open PR unless a green `full` exists for the current commit.
- Every commit is signed off (DCO) and follows Conventional Commits, checked by a gate.
- Not run locally, and listed in every report so absence is never read as approval: secret scanning
  (covered by GitHub push protection) and static analysis (Semgrep, not set up).

## Consequences

- No CI is required to merge; there is no automatic proof for outside PRs, only the maintainer's rerun.
- Adding a workflow later (to check outside PRs for free) stays possible and needs a new ADR.
- Rust and TypeScript toolchains must be installed to run `pnpm gates`; `cargo-audit` is needed for
  the Security gate (`cargo install cargo-audit --locked`).
