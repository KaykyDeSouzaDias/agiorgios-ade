# 0004: MVP scope — no cards, kanban, Jira, hours or reports

Status: Accepted
Date: 2026-12-01

## Context

Early planning centered on cards and a kanban board. It made the MVP too complex; the goal is
something shippable that the maintainer can use soon.

## Decision

The MVP is: workspaces, persistent sessions, real terminals (shell/Claude/Codex), the funnel
(pull → branch → worktree), save/resume, the cleanup list and the read-only diff panel.

Out of the MVP: cards/kanban, Jira, hours, release reports, branch-vs-base and per-commit diffs,
deleting branches after merges, GitHub API integration, an in-app code viewer.

## Consequences

- Dead card code in the prototype is ignored; do not port it.
- Post-MVP items are listed in `ROADMAP.md` and labeled `post-mvp`; "not now" is a valid answer to contributors.
