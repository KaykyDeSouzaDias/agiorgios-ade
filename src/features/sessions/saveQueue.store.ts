import { create } from "zustand";
import type { Session } from "@/lib/store";

export type SaveJobStatus = "queued" | "saving" | "done" | "failed";

export interface SaveJob {
  session: Session;
  worktree: string;
  acceptIgnoredLoss: boolean;
  status: SaveJobStatus;
  /** Why a failed save stopped. */
  message?: string;
  /** Files the app will not delete on its own (a failed save only). */
  leftovers?: string[];
  /** The user has opened the bell since this job finished. */
  seen: boolean;
  /** The finish toast is still on screen. */
  toast: boolean;
}

interface SaveQueueState {
  jobs: SaveJob[];
  /** Adds a job at the end; a session already waiting or saving is ignored, a finished entry is replaced. */
  enqueue: (session: Session, worktree: string, acceptIgnoredLoss: boolean) => boolean;
  start: (sessionId: string) => void;
  finish: (
    sessionId: string,
    outcome: { ok: true } | { ok: false; message: string; leftovers?: string[] },
  ) => void;
  /** The bell was opened: finished jobs count as read. */
  markSeen: () => void;
  dismissToast: (sessionId: string) => void;
  /** Removes finished jobs from the list. */
  clearFinished: () => void;
}

const pending = (job: SaveJob) => job.status === "queued" || job.status === "saving";

export const useSaveQueueStore = create<SaveQueueState>((set, get) => ({
  jobs: [],

  enqueue: (session, worktree, acceptIgnoredLoss) => {
    const existing = get().jobs.find((j) => j.session.id === session.id);
    if (existing && pending(existing)) return false;
    const job: SaveJob = {
      session,
      worktree,
      acceptIgnoredLoss,
      status: "queued",
      seen: false,
      toast: false,
    };
    set((s) => ({ jobs: [...s.jobs.filter((j) => j.session.id !== session.id), job] }));
    return true;
  },

  start: (sessionId) =>
    set((s) => ({
      jobs: s.jobs.map((j) => (j.session.id === sessionId ? { ...j, status: "saving" } : j)),
    })),

  finish: (sessionId, outcome) =>
    set((s) => ({
      jobs: s.jobs.map((j) =>
        j.session.id === sessionId
          ? {
              ...j,
              status: outcome.ok ? "done" : "failed",
              message: outcome.ok ? undefined : outcome.message,
              leftovers: outcome.ok ? undefined : outcome.leftovers,
              seen: false,
              toast: true,
            }
          : j,
      ),
    })),

  markSeen: () =>
    set((s) => ({ jobs: s.jobs.map((j) => (pending(j) ? j : { ...j, seen: true })) })),

  dismissToast: (sessionId) =>
    set((s) => ({
      jobs: s.jobs.map((j) => (j.session.id === sessionId ? { ...j, toast: false } : j)),
    })),

  clearFinished: () => set((s) => ({ jobs: s.jobs.filter(pending) })),
}));

/** Saves still waiting or running: closing the app now would interrupt them. */
export function pendingCount(jobs: SaveJob[]): number {
  return jobs.filter(pending).length;
}

/** Ids of the sessions being saved or waiting to be: the rail locks them. */
export function lockedSessionIds(jobs: SaveJob[]): Set<string> {
  return new Set(jobs.filter(pending).map((j) => j.session.id));
}

/** What the bell badge counts: jobs still running plus finished ones the user has not looked at. */
export function unreadCount(jobs: SaveJob[]): number {
  return jobs.filter((j) => pending(j) || !j.seen).length;
}
