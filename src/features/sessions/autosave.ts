import { onLayoutWritten } from "@/features/terminals/dockLayout";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { updateSession } from "@/lib/store";
import { useSessionsStore } from "./sessions.store";
import { terminalSnapshot } from "./snapshot";

/** Moving a card fires many layout events; one write follows the last of them. */
const DELAY_MS = 800;

const timers = new Map<string, ReturnType<typeof setTimeout>>();

async function write(sessionId: string): Promise<void> {
  timers.delete(sessionId);
  const terminals = useTerminalsStore.getState();
  const session = useSessionsStore.getState().sessions.find((s) => s.id === sessionId);
  // A session being saved holds its terminals and is about to close them: Save records the arrangement itself.
  if (!session || session.status !== "active" || terminals.held[sessionId]) return;
  const snapshot = terminalSnapshot(sessionId);
  if (!snapshot.panes) return;
  if (
    snapshot.layout === session.layout &&
    JSON.stringify(snapshot.panes) === JSON.stringify(session.panes)
  ) {
    return;
  }
  try {
    useSessionsStore.getState().replace(await updateSession(sessionId, snapshot));
  } catch {
    // The terminals keep working; the arrangement is written again on the next change or at Save.
  }
}

function schedule(sessionId: string): void {
  clearTimeout(timers.get(sessionId));
  timers.set(
    sessionId,
    setTimeout(() => void write(sessionId), DELAY_MS),
  );
}

/**
 * Keeps the terminals of an active session and their arrangement in its record as they change, so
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
