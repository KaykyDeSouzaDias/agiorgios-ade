# 0018: Job status comes from Claude Code hooks and a PowerShell integration

Status: Accepted
Date: 2026-12-23

## Context

With several sessions open, the user assumed work was finished when it was not. The app must say, for
every session and conversation, whether an agent or a long script is working, waiting for the user or
done. Reading the terminal output would depend on the wording of the TUI and on the language of the
conversation, and a main turn can end while subagents are still running.

## Decision

1. **Claude Code** reports through its own hooks. The app writes a settings file and every terminal gets
   a `claude` function that adds `--settings <file>`, so a `claude` typed by hand reports too. Hooks
   merge with the user's and the project's; no file of theirs is edited.
2. The hook is the app's executable (`agiorgios agent-hook`). It keeps only the event name, the subagent
   id, and the type and command of each running background task, in one small file per event in the app
   data directory, which the app reads and deletes. No prompt, answer or file content.
3. A turn is **done** only when `Stop` lists no background task that is expected to end. A command that
   looks like a server or a watcher (`dev`, `serve`, `start`, `watch`, `compose up`...) does not count
   and is shown as "left running". Anything not recognised counts as work: showing "working" too long is
   safer than "done" too early.
4. **Shell commands** are reported by PowerShell (prompt and `PSConsoleHostReadLine` wrappers, OSC 6973).
   Only commands running 10 seconds or more are worth telling about.
5. The state lives in memory with the terminals. A result is cleared once its session or conversation
   tab is open with the window in front, and in the mosaic only when its terminal is clicked or typed in; otherwise a Windows notification is sent (`tauri-plugin-notification`).

## Consequences

- Independent of the conversation's language and of how Claude Code draws its screen.
- A user's own `claude` function or alias is left alone, and then that terminal reports no agent status.
- Claude Code older than the `Interrupt` hook (2.1.335) stays "working" after Esc until the next event.
- A permission answer has no hook; Enter or an option number in that terminal stands for it.
- The server detection is a heuristic over the command text.
- Codex and other agents have no status yet; they need their own source.
