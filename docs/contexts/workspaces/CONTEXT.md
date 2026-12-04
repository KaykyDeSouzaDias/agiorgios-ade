# Workspaces

Separate areas of life/work (work, personal, freelance). Each has its own repos, Sessions and rule.

## Language

**Workspace**:
A named container of Repo presets and Sessions. Switched from the left rail.

**Workspace rule**:
How agents may behave in this Workspace, e.g. "careful: agents never push" vs "free: agents may push and open PRs".

**Workspace slug**:
Folder-safe, lowercase, unique name set when the Workspace is created and never changed by a rename. It is the `<workspace-slug>` part of the worktree path ([ADR 0010](../../adr/0010-store-and-worktree-path.md)).

## Rules

- A Session belongs to exactly one Workspace.
- Switching Workspace never stops terminals of another Workspace.
- No cards, kanban, Jira or hours in the MVP ([ADR 0004](../../adr/0004-mvp-scope-no-cards.md)).
