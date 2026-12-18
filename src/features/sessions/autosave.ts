import { onLayoutWritten } from "@/features/terminals/dockLayout";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { findOwner } from "./owners";
import { terminalSnapshot } from "./snapshot";

/** Moving a card fires many layout events; one write follows the last of them. */
const DELAY_MS = 800;

const timers = new Map<string, ReturnType<typeof setTimeout>>();

async function write(ownerId: string): Promise<void> {
  timers.delete(ownerId);
  const terminals = useTerminalsStore.getState();
  const owner = findOwner(ownerId);
  // A session being saved holds its terminals and is about to close them: Save records the arrangement itself.
  if (!owner || !owner.active || terminals.held[ownerId]) return;
  const snapshot = terminalSnapshot(ownerId);
  if (!snapshot.panes) return;
  if (
    snapshot.layout === owner.layout &&
    JSON.stringify(snapshot.panes) === JSON.stringify(owner.panes)
  ) {
    return;
  }
  try {
    await owner.persist(snapshot);
  } catch {
    // The terminals keep working; the arrangement is written again on the next change or at Save.
  }
}

function schedule(ownerId: string): void {
  clearTimeout(timers.get(ownerId));
  timers.set(
    ownerId,
    setTimeout(() => void write(ownerId), DELAY_MS),
  );
}

/**
 * Keeps the terminals of an active session or conversation and their arrangement in its record as they change, so
 * closing the app without saving the session loses nothing: the next run reopens them as they were.
 */
onLayoutWritten((name) => schedule(name));

useTerminalsStore.subscribe((state, previous) => {
  for (const [sessionId, panes] of Object.entries(state.bySession)) {
    const before = previous.bySession[sessionId];
    const same =
      before?.length === panes.length && before.every((pane, i) => pane.id === panes[i]?.id);
    if (!same) schedule(sessionId);
  }
});
