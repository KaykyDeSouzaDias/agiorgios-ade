import { readLayout } from "@/features/terminals/dockLayout";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import type { SessionPatch } from "@/lib/store";

/**
 * Which terminals a session has open and how the user arranged them, as the session record keeps
 * them. Empty when no terminal runs (nothing started in this run: the record keeps what it had).
 */
export function terminalSnapshot(sessionId: string): SessionPatch {
  const open = useTerminalsStore.getState().bySession[sessionId] ?? [];
  if (open.length === 0) return {};
  const panes = open.map(({ id, kind, place }) => ({ id, kind, place }));
  const arrangement = readLayout(sessionId);
  return { panes, layout: arrangement ? JSON.stringify(arrangement) : "" };
}
