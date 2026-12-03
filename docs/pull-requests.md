# Pull requests

## Commits

[Conventional Commits](https://www.conventionalcommits.org): `type(scope): message`, in English.
Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `ci`, `build`. Scope is a
context name (`sessions`, `git`, `terminals`, `diff`, `workspaces`) or `deps`/`ci`. Commit messages
feed the changelog, so write them for a reader of the release notes.

## Structure of a PR

`.github/pull_request_template.md` pre-fills these sections:

1. **What** — what changed, enough that a reviewer need not read the diff cold.
2. **Why** — the goal; link the issue (`Closes #123`).
3. **How to test** — steps, or the test that covers it.
4. **Checklist** — tests added, docs/ADR updated, no code copied from an incompatible license (see [[open-source]]), screenshots for UI changes.

## Opening a PR

Use `pnpm pr` (see [[testing]]): it runs the full gates, pushes, and creates the PR. Commit first
(`git commit -s`), then:

```bash
pnpm pr --title "feat(sessions): add save action" --body-file body.md --reviewer KaykyDeSouzaDias --label feat
```

A Claude Code hook (`.claude/settings.json`) blocks a direct `gh pr create`, and a push to a branch
with an open PR, unless a green `full` run exists for the current commit.

## Rules

- One PR = one concern. Large PRs are split before review.
- `main` is protected: PR required, CI green, at least the maintainer's approval, no force-push.
- Squash-merge with a Conventional Commit title.
- Labels mirror the commit type, plus `good first issue`, `help wanted`, `needs-triage` on issues.
- Behavior changes that affect the session model or the git flow need an ADR in the same PR.
