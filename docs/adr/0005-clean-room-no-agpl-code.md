# 0005: Clean-room — no code from AGPL projects

Status: Accepted
Date: 2026-12-01

## Context

Agiorgios was inspired by Alethe (AGPL) and Orca. Copying AGPL code into an MIT project would force
the whole project under AGPL terms and break the license choice in [ADR 0002](0002-license-mit.md).

## Decision

- Ideas, product flows and public behavior may inspire the design. **Source code, assets and text may not be copied or ported**, by humans or by AI agents.
- The reference clones used for study stay outside the repo.
- The PR template includes a checkbox confirming no code was copied from an incompatible license.
- Dependencies must be license-compatible with MIT (check in CI, e.g. `cargo deny` / a license checker for npm).

## Consequences

- Reviewers may ask for a rewrite when code looks too similar to a known project.
- Agent instructions in `CLAUDE.md` must not point agents at the reference repos as a source to copy from.
