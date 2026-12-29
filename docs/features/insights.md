# Insights

![Insights](../assets/features/insights.gif)

Numbers about how you use a workspace, on its page. Everything is computed on your machine.

## What the page shows

- **Finished sessions**: sessions saved in the last 30 days.
- **Worktrees on disk**: the size of the active worktrees, and how much [folder cleanup](cleanup.md) can free.
- **Time in agents** and **waiting for you**: the last 7 days.
- **Session activity**: sessions per day, and the peak of sessions working in parallel.
- **Local commits**: what the session branches gained in the last 7 days, without merge and `wip:` commits.
- **Claude Code tokens**: input, output, cache read and cache write, per session and per model, for the last 7 days.

A number that is still loading or cannot be read shows a dash. These are usage numbers for you, not timesheets, billing or reports.

## Where the numbers come from

- **Commits** come from your local git. Nothing is fetched.
- **Tokens** come from Claude Code's transcripts on your machine: only the model, message id, time and token counts are read, when the page is open, and nothing is stored. There is no conversion to money.
- **Time and parallel peaks** come from the [job status](job-status.md) signals, kept for 90 days in `activity.jsonl` in the app data folder (time, terminal id, state).

Decision record: [ADR 0020](../adr/0020-local-usage-insights.md).

## Limits

- Time in agents starts counting when you install this version. Tokens also cover older transcripts.
- Deleting a session or its transcripts removes it from the numbers.
- A computer put to sleep in the middle of a turn counts the sleep as time.
- A branch merged into its base without squashing has no commits of its own left to count.

<sub>[Back to the README](../../README.md#features)</sub>
