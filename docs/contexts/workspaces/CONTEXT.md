# Workspaces

Separate areas of life/work (work, personal, freelance). Each has its own repos, Sessions and rule.

## Language

**Workspace**:
A named container of Repo presets and Sessions. Switched from the left rail.

**Workspace rule**:
How agents may behave in this Workspace, e.g. "careful: agents never push" vs "free: agents may push and open PRs".

## Rules

- A Session belongs to exactly one Workspace.
- Switching Workspace never stops terminals of another Workspace.
- No cards, kanban, Jira or hours in the MVP ([ADR 0004](../../adr/0004-mvp-scope-no-cards.md)).
