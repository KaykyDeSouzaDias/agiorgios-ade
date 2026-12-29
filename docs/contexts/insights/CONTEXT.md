# Insights

Numbers about a Workspace's Sessions, shown on the workspace page. Read-only, computed on the user's
machine ([ADR 0020](../../adr/0020-local-usage-insights.md)). Does not cover hours, billing or reports.

## Language

**Finished session**:
A Saved session. The card counts the ones saved in the last 30 days.
_Avoid_: Done, Closed, Archived

**Local commits**:
Commits a Session's branch has on top of its base branch, without merges and WIP commits, in the last 7 days.

**Token usage**:
What Claude Code reports it spent: input, output, cache read and cache write, per Session and per model.
_Avoid_: Cost

**Reclaimable space**:
The size of the folders the Cleanup list would pre-select.
