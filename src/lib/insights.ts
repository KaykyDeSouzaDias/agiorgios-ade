import { invoke } from "@tauri-apps/api/core";

/** Mirrors `src-tauri/src/insights` (ADR 0019). */

export interface Tokens {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export interface SessionUsage {
  sessionId: string;
  models: (Tokens & { model: string })[];
}

export interface WorkspaceInsights {
  commits: number;
  /** Only the sessions that spent tokens in the period. */
  usage: SessionUsage[];
}

/** Commits and Claude token usage of the workspace's sessions since `sinceMs`. Read-only. */
export const workspaceInsights = (workspaceId: string, sinceMs: number) =>
  invoke<WorkspaceInsights>("workspace_insights", { workspaceId, sinceMs });

/** What a terminal is doing, as recorded. `start` and `stop` are the app's own, with no pane. */
export type Phase = "working" | "waiting" | "shell" | "idle";

export interface ActivityEvent {
  at: number;
  pane?: string;
  phase: Phase | "start" | "stop";
}

export const recordActivity = (pane: string, phase: Phase) =>
  invoke<null>("activity_record", { pane, phase });

export const activityEvents = () => invoke<ActivityEvent[]>("activity_events");
