import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { updateSession } from "@/lib/store";
import { useSessionsStore } from "./sessions.store";

let writing: Promise<unknown> = Promise.resolve();

/**
 * Keeps the Claude Code conversation of every pane (the first one and any started later in an extra
 * terminal) in the session's `conversations`, so saving the session keeps them all.
 */
function record(sessionId: string, paneId: string, id: string): void {
  writing = writing.then(async () => {
    const session = useSessionsStore.getState().sessions.find((s) => s.id === sessionId);
    if (!session || session.conversations.some((c) => c.paneId === paneId && c.id === id)) return;
    const conversations = [
      ...session.conversations.filter((c) => c.paneId !== paneId),
      { paneId, id, kind: "claude" as const },
    ];
    try {
      useSessionsStore.getState().replace(await updateSession(sessionId, { conversations }));
    } catch {
      // The header still shows it; only a later Resume would not know the conversation.
    }
  });
}

useTerminalsStore.subscribe((state, previous) => {
  for (const [sessionId, panes] of Object.entries(state.bySession)) {
    const before = previous.bySession[sessionId] ?? [];
    for (const pane of panes) {
      const was = before.find((p) => p.id === pane.id)?.resume;
      if (pane.resume && pane.resume !== was) record(sessionId, pane.id, pane.resume);
    }
  }
});
