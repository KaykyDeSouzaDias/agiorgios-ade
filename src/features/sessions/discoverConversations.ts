import { claudeTypedAt } from "@/features/terminals/registry";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { claudeConversationsSince } from "@/lib/system";
import type { ConversationRef, Session } from "@/lib/store";
import { useSessionsStore } from "./sessions.store";

/**
 * Claude Code does not print its conversation id, so a terminal where the user typed `claude` by hand
 * has none recorded. Before Save closes the terminals, the id is found from the transcripts Claude
 * wrote in the terminal's folder since that moment. Returns the session's conversations, completed.
 */
export async function discoverConversations(
  session: Session,
  worktree: string,
): Promise<ConversationRef[]> {
  const panes = useTerminalsStore.getState().bySession[session.id] ?? [];
  // The store has what output detection recorded since the page that called this was rendered.
  const current = useSessionsStore.getState().sessions.find((s) => s.id === session.id);
  const found = [...(current ?? session).conversations];
  for (const pane of panes) {
    const since = claudeTypedAt(pane.id);
    if (since === undefined || found.some((c) => c.paneId === pane.id)) continue;
    const cwd = pane.place === "repo" ? session.repo : worktree;
    const ids = await claudeConversationsSince(cwd, since).catch(() => [] as string[]);
    const free = ids.find((id) => !found.some((c) => c.id === id));
    if (free) found.push({ paneId: pane.id, id: free, kind: "claude" });
  }
  return found;
}
