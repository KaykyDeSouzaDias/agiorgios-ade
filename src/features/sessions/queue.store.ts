import { create } from "zustand";
import type { Session } from "@/lib/store";
import { repoKey, type BranchMode } from "./newSessionRules";

type JobStatus = "queued" | "running" | "done" | "failed";

/** What the New session form asked for; kept so a failed creation can be retried or reviewed. */
export interface CreateRequest {
  workspaceId: string;
  repo: string;
  base: string;
  branch: string;
  mode: BranchMode;
  /** Empty means "use the branch name". */
  name: string;
  savePreset: boolean;
  continueOnPullFailure: boolean;
  /** Git-ignored paths of the repo to copy into the worktree. */
  copyIgnored: string[];
}

interface JobState {
  id: string;
  status: JobStatus;
  /** Why a failed job stopped. */
  message?: string;
  /** The user has opened the bell since this job finished. */
  seen: boolean;
  /** The finish toast is still on screen. */
  toast: boolean;
}

export interface SaveJob extends JobState {
  kind: "save";
  session: Session;
  worktree: string;
  acceptIgnoredLoss: boolean;
  /** Files the app will not delete on its own (a failed save only). */
  leftovers?: string[];
}

export interface CreateJob extends JobState {
  kind: "create";
  request: CreateRequest;
  /** The session, once it was created. */
  session?: Session;
  /** The base could not be updated; the user may open from the local base instead. */
  pullFailed?: boolean;
  /** The session exists, but some of the chosen files were not copied. */
  warning?: string;
}

export type QueueJob = SaveJob | CreateJob;

export type JobOutcome =
  | { ok: true; session?: Session; warning?: string }
  | { ok: false; message: string; leftovers?: string[]; pullFailed?: boolean };

interface QueueState {
  jobs: QueueJob[];
  /** Adds a job at the end; one already waiting or running is ignored, a finished entry is replaced. */
  enqueue: (job: QueueJob) => boolean;
  start: (id: string) => void;
  finish: (id: string, outcome: JobOutcome) => void;
  /** The bell was opened: finished jobs count as read. */
  markSeen: () => void;
  dismissToast: (id: string) => void;
  /** Removes finished jobs from the list. */
  clearFinished: () => void;
}

const pending = (job: QueueJob) => job.status === "queued" || job.status === "running";

export const useQueueStore = create<QueueState>((set, get) => {
  const patch = (id: string, change: (job: QueueJob) => QueueJob) =>
    set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? change(j) : j)) }));

  return {
    jobs: [],

    enqueue: (job) => {
      const existing = get().jobs.find((j) => j.id === job.id);
      if (existing && pending(existing)) return false;
      set((s) => ({ jobs: [...s.jobs.filter((j) => j.id !== job.id), job] }));
      return true;
    },

    start: (id) => patch(id, (j) => ({ ...j, status: "running" })),

    finish: (id, { ok, ...details }) =>
      patch(id, (j) => ({
        ...j,
        ...details,
        status: ok ? "done" : "failed",
        seen: false,
        toast: true,
      })),

    markSeen: () =>
      set((s) => ({ jobs: s.jobs.map((j) => (pending(j) ? j : { ...j, seen: true })) })),

    dismissToast: (id) => patch(id, (j) => ({ ...j, toast: false })),

    clearFinished: () => set((s) => ({ jobs: s.jobs.filter(pending) })),
  };
});

/** One creation per repo and branch. */
export function createJobId(repo: string, branch: string): string {
  return `create:${repoKey(repo)}:${branch}`;
}

/** The name a job goes by on screen. */
export function jobName(job: QueueJob): string {
  if (job.kind === "save") return job.session.name;
  return job.request.name.trim() || job.request.branch;
}

/** Jobs still waiting or running: closing the app now would interrupt them. */
export function pendingCount(jobs: QueueJob[]): number {
  return jobs.filter(pending).length;
}

/** Sessions still waiting to be created, or being created. */
export function pendingCreations(jobs: QueueJob[]): CreateJob[] {
  return jobs.filter((j): j is CreateJob => j.kind === "create" && pending(j));
}

/** Ids of the sessions being saved or waiting to be: the rail locks them. */
export function lockedSessionIds(jobs: QueueJob[]): Set<string> {
  return new Set(
    jobs.filter((j): j is SaveJob => j.kind === "save" && pending(j)).map((j) => j.session.id),
  );
}

/** What the bell badge counts: jobs still running plus finished ones the user has not looked at. */
export function unreadCount(jobs: QueueJob[]): number {
  return jobs.filter((j) => pending(j) || !j.seen).length;
}
