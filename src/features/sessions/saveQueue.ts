import { saveSessionFlow } from "./lifecycle";
import { useSaveQueueStore } from "./saveQueue.store";
import { useSessionsStore } from "./sessions.store";
import type { Session } from "@/lib/store";

let draining = false;

/** Saves the waiting sessions one at a time: folders are removed in turn, so a lock on one cannot stall the rest. */
async function drain(): Promise<void> {
  if (draining) return;
  draining = true;
  try {
    for (;;) {
      const next = useSaveQueueStore.getState().jobs.find((j) => j.status === "queued");
      if (!next) return;
      const queue = useSaveQueueStore.getState();
      queue.start(next.session.id);
      const result = await saveSessionFlow(next.session, next.worktree, next.acceptIgnoredLoss);
      queue.finish(
        next.session.id,
        result.ok
          ? { ok: true }
          : { ok: false, message: result.message, leftovers: result.leftovers },
      );
    }
  } finally {
    draining = false;
  }
}

/**
 * Save in the background: the session's tab closes and the rail locks it while the queue works.
 * Returns false when the session is already waiting or being saved.
 */
export function queueSave(session: Session, worktree: string, acceptIgnoredLoss: boolean): boolean {
  if (!useSaveQueueStore.getState().enqueue(session, worktree, acceptIgnoredLoss)) return false;
  useSessionsStore.getState().closeTab(session.id);
  void drain();
  return true;
}
