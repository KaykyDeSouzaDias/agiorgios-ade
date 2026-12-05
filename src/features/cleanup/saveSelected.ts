import { saveSessionFlow } from "@/features/sessions/lifecycle";
import type { CleanupRow } from "./cleanupRows";

export type RowOutcome = { ok: true } | { ok: false; message: string };

/**
 * Saves the rows one after another (folders are removed one at a time, so a lock on one cannot
 * stall the others). `onDone` fires after each so the dialog can update its list as it goes.
 */
export async function saveSelected(
  rows: CleanupRow[],
  acceptIgnoredLoss: boolean,
  onDone: (id: string, outcome: RowOutcome) => void,
): Promise<void> {
  for (const row of rows) {
    const result = await saveSessionFlow(row.session, row.worktree, acceptIgnoredLoss);
    onDone(row.session.id, result.ok ? { ok: true } : { ok: false, message: result.message });
  }
}
