import type { Session } from "@/lib/store";

const DAY_MS = 86_400_000;

/** How many calendar days, today included, the activity numbers cover. */
export const ACTIVITY_DAYS = 7;
const FINISHED_DAYS = 30;

/** Local midnight that opens the activity period. */
export function activityStart(now: Date): number {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (ACTIVITY_DAYS - 1));
  return start.getTime();
}

/** A session is finished when it is saved; this counts the ones saved in the last 30 days. */
export function finishedRecently(sessions: Session[], now = Date.now()): number {
  const since = now - FINISHED_DAYS * DAY_MS;
  return sessions.filter((s) => s.status === "saved" && (s.savedAt ?? s.updatedAt) >= since).length;
}
