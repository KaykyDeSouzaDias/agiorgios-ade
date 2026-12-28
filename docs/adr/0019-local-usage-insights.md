# 0019: Local usage insights on the workspace page

Status: Accepted
Date: 2026-12-24

## Context

The workspace page has cards with no data (issue #9). [ADR 0004](0004-mvp-scope-no-cards.md) keeps
hours and release reports out of the MVP, so the line between those and usage numbers has to be drawn.

## Decision

1. **Insights describe how the app is being used, to the person using it.** Counts, sizes, tokens and
   time in agents on screen are in. Timesheets, per-person or per-task billing, exports and release
   reports stay out, as in ADR 0004.
2. **A session is finished when it is saved.** There is no third state: an unsaved session still has
   work to do. The record gains `savedAt` (cleared on Resume); older saved sessions use `updatedAt`.
3. **Commits** are the branch's own commits in the last 7 days, from the local git, without merge and
   `wip:` commits.
4. **Tokens** come from Claude Code's transcripts, per session and per model. This is the first time
   the app reads inside them: it takes only the model, message id, time and token counts, when the
   page is open, and stores nothing. No conversion to money.
5. **Disk** is the size of the active worktrees, and what the folder cleanup would pre-select is shown
   as space that can be freed.
6. **Time in agents, waiting for the user and parallel peaks** come from the job status signals
   ([ADR 0018](0018-job-status-from-hooks.md)). Each change of phase of a terminal is a line in
   `activity.jsonl` in the app data directory (time, terminal id, phase), kept for 90 days. Closing the
   app writes a stop; after a crash, what was open ends at the last line written.

## Consequences

- Nothing leaves the machine.
- Tokens have history from before this feature; time in agents will not.
- A change in the transcript format makes the token numbers disappear, not the page.
- Deleting a session or its transcripts removes it from the numbers.
- A computer put to sleep in the middle of a turn counts the sleep as time.
- Only Claude Code and shell commands are measured, as in ADR 0018; Codex joins with its integration.
- A branch merged into its base without squashing has no commits of its own left to count.
