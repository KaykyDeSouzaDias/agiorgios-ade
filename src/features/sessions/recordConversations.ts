import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { findOwner } from "./owners";

let writing: Promise<unknown> = Promise.resolve();

/**
 * Keeps the Claude Code conversation of every pane (the first one and any started later in an extra
 * terminal) in the owner's `conversations` (a session or a conversation), so saving the session keeps them all.
 */
function record(ownerId: string, paneId: string, id: string): void {
  writing = writing.then(async () => {
    const owner = findOwner(ownerId);
    if (!owner || owner.conversations.some((c) => c.paneId === paneId && c.id === id)) return;
    const conversations = [
      ...owner.conversations.filter((c) => c.paneId !== paneId),
      { paneId, id, kind: "claude" as const },
    ];
    try {
      await owner.persist({ conversations });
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
