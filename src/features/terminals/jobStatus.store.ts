import { create } from "zustand";
import type { AgentEvent } from "@/lib/jobs";
import {
  agentStep,
  answered,
  combine,
  commandEnded,
  commandRanLong,
  commandStarted,
  idleJob,
  LONG_COMMAND_MS,
  ownerOfPane,
  seen,
  type JobState,
  type PaneJob,
} from "./jobStatus";

interface JobsState {
  /** Only the terminals that reported something; kept in memory, like the terminals themselves. */
  byPane: Record<string, PaneJob>;
  agentEvent: (event: AgentEvent) => void;
  /** What the user typed in a terminal, which may answer the question it shows. */
  input: (paneId: string, data: string) => void;
  commandStart: (paneId: string, line: string) => void;
  commandEnd: (paneId: string, code: number) => void;
  /** Marks the results of the terminals the user looked at. */
  see: (looked: (paneId: string) => boolean) => void;
  drop: (paneId: string) => void;
}

/** One per running command, to notice when it becomes a long one. */
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function stopTimer(paneId: string) {
  clearTimeout(timers.get(paneId));
  timers.delete(paneId);
}

export const useJobsStore = create<JobsState>((set) => {
  const update = (paneId: string, step: (job: PaneJob) => PaneJob) =>
    set((s) => {
      const job = s.byPane[paneId] ?? idleJob;
      const next = step(job);
      return next === job ? s : { byPane: { ...s.byPane, [paneId]: next } };
    });

  return {
    byPane: {},
    agentEvent: (event) => update(event.pane, (job) => agentStep(job, event)),
    input: (paneId, data) => update(paneId, (job) => answered(job, data)),
    commandStart: (paneId, line) => {
      stopTimer(paneId);
      update(paneId, (job) => commandStarted(job, line));
      timers.set(
        paneId,
        setTimeout(() => update(paneId, commandRanLong), LONG_COMMAND_MS),
      );
    },
    commandEnd: (paneId, code) => {
      stopTimer(paneId);
      update(paneId, (job) => commandEnded(job, code));
    },
    see: (looked) =>
      set((s) => {
        const news = Object.entries(s.byPane).flatMap(([id, job]) => {
          const next = looked(id) ? seen(job) : job;
          return next === job ? [] : [[id, next] as const];
        });
        return news.length === 0 ? s : { byPane: { ...s.byPane, ...Object.fromEntries(news) } };
      }),
    drop: (paneId) => {
      stopTimer(paneId);
      set((s) => ({
        byPane: Object.fromEntries(Object.entries(s.byPane).filter(([id]) => id !== paneId)),
      }));
    },
  };
});

export const selectPaneJob = (paneId: string) => (s: JobsState) => s.byPane[paneId] ?? idleJob;

/** The combined state of every terminal of these sessions or conversations. */
export const selectOwnersState =
  (...owners: string[]) =>
  (s: JobsState): JobState =>
    combine(
      Object.entries(s.byPane)
        .filter(([id]) => owners.includes(ownerOfPane(id)))
        .map(([, job]) => job.state),
    );
