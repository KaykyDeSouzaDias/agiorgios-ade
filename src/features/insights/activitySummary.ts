import { ownerOfPane } from "@/features/terminals/jobStatus";
import type { ActivityEvent, Phase } from "@/lib/insights";
import { ACTIVITY_DAYS, activityStart } from "./period";

interface Interval {
  session: string;
  phase: Exclude<Phase, "idle">;
  from: number;
  to: number;
  /** The terminal moved on by itself, not because the app closed or the period is still running. */
  closed: boolean;
}

export interface DayActivity {
  claude: number;
  shell: number;
}

export interface ActivitySummary {
  /** Time Claude Code spent working, terminals in parallel added up. */
  agentMs: number;
  /** `agentMs` over the sessions where an agent worked. */
  perSessionMs: number;
  /** Time an agent sat waiting for a permission or an answer. */
  waitingMs: number;
  /** Mean of the waits that ended. */
  answerMs: number;
  /** Most sessions working at the same moment. */
  peak: number;
  /** One per day of the period, today last. */
  days: DayActivity[];
}

type Open = Map<string, { phase: Interval["phase"]; from: number }>;

/** Turns the changes of phase into stretches of time. */
function intervals(events: ActivityEvent[], now: number): Interval[] {
  const open: Open = new Map();
  const found: Interval[] = [];
  const close = (pane: string, to: number, closed: boolean) => {
    const current = open.get(pane);
    if (!current) return;
    open.delete(pane);
    found.push({ ...current, session: ownerOfPane(pane), to, closed });
  };
  let last = 0;
  for (const { at, pane = "", phase } of events) {
    if (phase === "start" || phase === "stop") {
      // With no stop (the app was killed) the previous run is only known to its last event.
      for (const id of [...open.keys()]) close(id, phase === "stop" ? at : last, false);
    } else {
      close(pane, at, true);
      if (phase !== "idle") open.set(pane, { phase, from: at });
    }
    last = at;
  }
  for (const id of [...open.keys()]) close(id, now, false);
  return found;
}

const length = (list: Interval[]) => list.reduce((sum, i) => sum + i.to - i.from, 0);
const sessions = (list: Interval[]) => new Set(list.map((i) => i.session)).size;

/** Sessions with work at the same moment: the busiest moment is always the start of some stretch. */
function peakOf(list: Interval[]): number {
  const busy = list.filter((i) => i.phase !== "waiting");
  return Math.max(
    0,
    ...busy.map(({ from }) => sessions(busy.filter((i) => i.from <= from && i.to > from))),
  );
}

function daysOf(list: Interval[], since: number): DayActivity[] {
  return Array.from({ length: ACTIVITY_DAYS }, (_, index) => {
    // By the calendar, so a day with a clock change is still one day.
    const start = new Date(since);
    start.setDate(start.getDate() + index);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const during = list.filter((i) => i.from < end.getTime() && i.to > start.getTime());
    return {
      claude: sessions(during.filter((i) => i.phase !== "shell")),
      shell: sessions(during.filter((i) => i.phase === "shell")),
    };
  });
}

/** The numbers of the last 7 days for these sessions. */
export function summarize(
  events: ActivityEvent[],
  ids: ReadonlySet<string>,
  now: Date,
): ActivitySummary {
  const since = activityStart(now);
  const list = intervals(events, now.getTime())
    .filter((i) => ids.has(i.session) && i.to > since)
    .map((i) => ({ ...i, from: Math.max(i.from, since) }));
  const working = list.filter((i) => i.phase === "working");
  const waiting = list.filter((i) => i.phase === "waiting");
  const answered = waiting.filter((i) => i.closed);
  const agentMs = length(working);
  return {
    agentMs,
    perSessionMs: working.length === 0 ? 0 : agentMs / sessions(working),
    waitingMs: length(waiting),
    answerMs: answered.length === 0 ? 0 : length(answered) / answered.length,
    peak: peakOf(list),
    days: daysOf(list, since),
  };
}
