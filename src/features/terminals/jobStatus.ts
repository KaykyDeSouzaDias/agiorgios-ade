import type { AgentEvent } from "@/lib/jobs";

/**
 * What a terminal is doing (ADR 0018). `done` and `failed` are results the user has not looked at
 * yet; `attention` is an agent waiting for a permission or an answer.
 */
export type JobState = "idle" | "working" | "attention" | "done" | "failed";

/** A command running in the shell, as PowerShell announced it. */
interface Command {
  endless: boolean;
  /** Running for longer than `LONG_COMMAND_MS`. */
  long: boolean;
}

export interface PaneJob {
  state: JobState;
  /** A Claude Code session is running here: its hooks decide the state, not the shell. */
  agent: boolean;
  /** The subagent waiting for the user, or null for the main conversation. */
  asker: string | null;
  /** Never-ending processes left running after the agent finished. */
  background: number;
  command: Command | null;
}

/** A shell command shorter than this is not worth telling about. */
export const LONG_COMMAND_MS = 10_000;

export const idleJob: PaneJob = {
  state: "idle",
  agent: false,
  asker: null,
  background: 0,
  command: null,
};

const ENDLESS = [
  // The script names of dev servers and watchers: `npm start`, `pnpm tauri dev`, `yarn test:watch`.
  /(^|\s)([\w-]+:)?(dev|serve|start|watch|preview|runserver)(:[\w-]+)?(?=\s|$)/,
  /(^|\s)--watch(All)?(?=\s|=|$)/,
  /(^|\s)(nodemon|uvicorn|http\.server)(?=\s|$)/,
  /^\s*(npx\s+)?vite(\s+-|\s*$)/,
  /\btail\s+-[a-z]*f\b/i,
  /\bGet-Content\b.*\s-Wait\b/i,
  /\bdocker([ -])compose\s+up\b(?!.*(\s-d\b|--detach))/,
];

/**
 * Whether a command is one that runs until it is stopped (a dev server, a watcher), so it must not
 * keep a job "working" forever. Quoted text is ignored; anything not recognised is expected to end.
 */
export function isEndless(command: string): boolean {
  const bare = command.replace(/"[^"]*"|'[^']*'/g, '""');
  return ENDLESS.some((pattern) => pattern.test(bare));
}

type Background = NonNullable<AgentEvent["background"]>;

function finished(job: PaneJob, tasks: Background): PaneJob {
  const endless = tasks.filter((task) => task.command !== undefined && isEndless(task.command));
  const busy = tasks.length > endless.length;
  // A subagent still waiting for the user outlives the main turn that started it.
  if (busy && job.state === "attention" && job.asker !== null) return job;
  return {
    ...job,
    agent: true,
    asker: null,
    state: busy ? "working" : "done",
    background: endless.length,
  };
}

/** The job after a Claude Code hook. */
export function agentStep(job: PaneJob, event: AgentEvent): PaneJob {
  const agent = { ...job, agent: true };
  const actor = event.actor ?? null;
  switch (event.kind) {
    case "session":
      return { ...agent, state: "idle", asker: null, background: 0 };
    case "working":
      // Another subagent going on does not answer the one that is asking.
      if (job.state === "attention" && job.asker !== null && job.asker !== actor) return job;
      return { ...agent, state: "working", asker: null };
    case "attention":
      return { ...agent, state: "attention", asker: actor };
    case "done":
      return finished(job, event.background ?? []);
    case "failed":
      return { ...agent, state: "failed", asker: null };
    case "interrupted":
      return { ...agent, state: "idle", asker: null };
    case "end":
      return { ...job, agent: false, state: "idle", asker: null, background: 0 };
  }
}

export function commandStarted(job: PaneJob, line: string): PaneJob {
  // While Claude runs, what is typed goes to it, not to the shell.
  if (job.agent) return job;
  return { ...job, state: "idle", command: { endless: isEndless(line), long: false } };
}

export function commandRanLong(job: PaneJob): PaneJob {
  if (!job.command) return job;
  const state = job.agent || job.command.endless ? job.state : "working";
  return { ...job, state, command: { ...job.command, long: true } };
}

/** The shell is back at its prompt. */
export function commandEnded(job: PaneJob, code: number): PaneJob {
  const { command } = job;
  if (!command) return job;
  const ended = { ...job, command: null };
  // Claude was the command: the user closed it, or it died without saying so.
  if (job.agent) return { ...ended, agent: false, state: "idle", asker: null, background: 0 };
  // A server stopping is only news when it failed.
  if (!command.long || (command.endless && code === 0)) return { ...ended, state: "idle" };
  return { ...ended, state: code === 0 ? "done" : "failed" };
}

/**
 * The user typed an answer to the question on screen. Claude Code reports nothing when a permission
 * is granted, only when the tool ends, which can take minutes.
 */
export function answered(job: PaneJob, data: string): PaneJob {
  // Enter, or the number of an option. Escape is reported by the Interrupt hook.
  if (job.state !== "attention" || !/^(\r|[1-9])$/.test(data)) return job;
  return { ...job, state: "working", asker: null };
}

/** The user looked at the terminal: a result is no longer news. */
export function seen(job: PaneJob): PaneJob {
  return job.state === "done" || job.state === "failed" ? { ...job, state: "idle" } : job;
}

/** What one dot says for several terminals: the most urgent first, and never "done" while working. */
const PRIORITY: JobState[] = ["attention", "working", "failed", "done"];

export function combine(states: JobState[]): JobState {
  return PRIORITY.find((state) => states.includes(state)) ?? "idle";
}

/** The session or conversation of a terminal (`<owner>:claude`, `<owner>:extra:2`). */
export const ownerOfPane = (paneId: string) => paneId.split(":")[0] ?? paneId;
