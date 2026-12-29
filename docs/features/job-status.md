# Job status

See which agent is working, which one is waiting for you and which one is done, without opening each session.

## What the dot says

The dot of a session tells what its terminals are doing: in the tabs, in the rail, on the workspace row while it is closed, and on each terminal's card header (which also says it in words).

| State     | Dot                       | Meaning                                                     |
| --------- | ------------------------- | ----------------------------------------------------------- |
| Working   | amber, pulsing            | An agent, or a shell command running for 10 seconds or more |
| Needs you | red, pulsing, with a ring | The agent is waiting for a permission or an answer          |
| Finished  | green, with a ring        | The work ended and you have not looked at it yet            |
| Failed    | red, with a ring          | It stopped with an error and you have not looked at it yet  |

With nothing to tell, it is the plain session dot (filled for active, hollow for saved). With several terminals, the most urgent state wins, and a session is never shown as finished while one of them is still working.

A tab with a result you have not seen blinks as a whole (it stays tinted with reduced motion). A conversation shows the same states, over its chat icon.

## Notifications

When something happens in a terminal you are not looking at, Windows notifies you: finished, waiting for you, or stopped with an error.

A result is cleared when you open its session or conversation with the window in front. In the [All tab](mosaic.md), where everything is on screen, you have to click or type in that terminal.

## Where the signal comes from

- **Claude Code** reports through its own hooks. Every terminal has a `claude` function that adds the app's settings file, so a `claude` you type by hand reports too. Your own and your project's settings are not edited.
- **Shell commands** are announced by a PowerShell integration.
- A turn is finished only when no background task that is expected to end is still running. Dev servers and watchers do not count: they show as "left running".

Only the event name and the type and command of background tasks are kept, in small files the app deletes as it reads them. No prompt, answer or file content. Decision record: [ADR 0018](../adr/0018-job-status-from-hooks.md).

## Limits

- Claude Code and shell commands only. Codex comes with its integration.
- If you have your own `claude` function or alias, it is left alone and that terminal shows no agent status.
- With Claude Code older than 2.1.335, pressing Esc leaves the terminal as "working" until the next event.
- Telling a server or watcher apart is a guess from the command text.

<sub>[Back to the README](../../README.md#features)</sub>
