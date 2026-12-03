# Testing

## What runs where

| Layer                    | Tool                                                     | Notes                                                  |
| ------------------------ | -------------------------------------------------------- | ------------------------------------------------------ |
| React components, stores | Vitest + Testing Library                                 | stores tested without rendering                        |
| Rust (`git/`, `store/`)  | `cargo test`                                             | **real temporary git repos**, not mocks                |
| Rust (`pty/`)            | `cargo test`                                             | spawn a real shell, assert output; Windows CI required |
| End-to-end               | Playwright or `tauri-driver` (decide in the first spike) | post-MVP-skeleton                                      |

## Rules

- The git logic is the heart of the product, so it is tested against real repos created in a temp
  dir: `worktree add`, same-branch-in-two-worktrees refusal, dirty remove refusal, WIP commit, resume at the same path.
- Never skip a test with `.skip` or commit `.only`; CI blocks both.
- A bug fix starts with a failing test that reproduces it.
- Coverage is a signal, not a goal: start with a floor on `git/` and `store/` (high) and raise it as the code grows.

## Quality gates (local, zero tolerance)

Gates run on the developer's machine ([ADR 0006](adr/0006-local-quality-gates.md)):

```bash
pnpm gates          # full profile: every gate (the pre-push hook runs it when a NEW branch is pushed)
pnpm gates:quick    # cheaper profile (the pre-push hook runs it when pushing to an existing branch)
pnpm gates:approve 42   # maintainer: after `gh pr checkout 42`, run the full gates and publish `local-gates`
pnpm gates --fresh  # ignore the cache and rerun everything (also: node scripts/gates/run.ts --only <id>)
pnpm pr --title "feat(x): y" --body-file body.md --label feat   # full gates, push, open the PR
```

| Gate                       | Quick                                                 | What it checks                                                                 |
| -------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| Type Safety                | yes                                                   | `tsc --noEmit`, strict                                                         |
| Code Style                 | yes                                                   | Prettier, ESLint (`--max-warnings 0`), `cargo fmt`, `cargo clippy -D warnings` |
| Lockfile Integrity         | yes                                                   | `pnpm-lock.yaml` and `Cargo.lock` match their manifests                        |
| Focused/Skipped Tests      | yes                                                   | no focused or skipped tests (TS and Rust)                                      |
| Commit Messages            | yes                                                   | Conventional Commits and DCO sign-off on `origin/main..HEAD`                   |
| Code Complexity            | yes                                                   | cognitive complexity per function (limit in `policy.ts`)                       |
| Duplicated Code            | yes                                                   | jscpd, 0% over `src`, `scripts`, `src-tauri/src`                               |
| Dead Code                  | full                                                  | knip: unused files, exports, dependencies                                      |
| Security: Dependency Audit | full                                                  | `pnpm audit` and `cargo audit`, fail on high/critical                          |
| Build                      | full                                                  | `pnpm build` and `cargo check`, warnings fail                                  |
| Testing                    | quick: affected tests; full: all tests + 80% coverage | Vitest and `cargo test`                                                        |

Rules:

- **Zero tolerance.** No gate is report-only; a gate that breaks counts as failed. Limits live in
  `scripts/gates/policy.ts`; loosening one needs an ADR.
- Exceptions are explicit: an `eslint-disable` or ignore entry carries a comment with the reason.
- `scripts/gates/` is tested like any other code (`scripts/gates/*.test.ts`).
- Not run locally, and listed in every report: secret scanning (GitHub push protection) and static analysis (Semgrep).
- The git `pre-push` hook (Husky, installed by `pnpm install`) reads the refs git sends it: pushing a
  **new branch** runs the **full** profile, so a branch only reaches GitHub after passing every gate;
  pushing more commits to a branch that **already exists** runs only the `quick` profile, so routine
  pushes stay fast; deleting a branch runs nothing. It cannot be enforced on a
  contributor's machine (`git push --no-verify`, or a clone where `pnpm install` was skipped), so the
  merge is gated on the maintainer: `gh pr checkout <n> && pnpm gates:approve <n>` runs the full gates
  on the PR head and publishes the `local-gates` commit status that the ruleset of `main` requires.
- Prerequisite for the Security gate: `cargo install cargo-audit --locked`.
