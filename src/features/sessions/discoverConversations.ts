import { claudeTypedAt } from "@/features/terminals/registry";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { claudeConversationsSince } from "@/lib/system";
import type { ConversationRef, PaneRef, Session } from "@/lib/store";
import { useSessionsStore } from "./sessions.store";

/**
 * Claude Code does not print its conversation id, so a terminal where the user typed `claude` by hand
 * has none recorded. Before the terminals close, the id is found from the transcripts Claude wrote in
 * the terminal's folder since that moment. Returns the owner's conversations, completed. `cwdFor` says
 * where a terminal of each place runs.
 */
export async function discoverFor(
  ownerId: string,
  known: ConversationRef[],
  cwdFor: (place?: PaneRef["place"]) => string,
): Promise<ConversationRef[]> {
  const panes = useTerminalsStore.getState().bySession[ownerId] ?? [];
  const found = [...known];
  for (const pane of panes) {
    const since = claudeTypedAt(pane.id);
    if (since === undefined || found.some((c) => c.paneId === pane.id)) continue;
    const ids = await claudeConversationsSince(cwdFor(pane.place), since).catch(
      () => [] as string[],
    );
    const free = ids.find((id) => !found.some((c) => c.id === id));
    if (free) found.push({ paneId: pane.id, id: free, kind: "claude" });
  }
  return found;
}

/** The session's conversations, completed before Save closes its terminals. */
export function discoverConversations(
  session: Session,
  worktree: string,
): Promise<ConversationRef[]> {
  // The store has what output detection recorded since the page that called this was rendered.
  const current = useSessionsStore.getState().sessions.find((s) => s.id === session.id);
  return discoverFor(session.id, (current ?? session).conversations, (place) =>
    place === "repo" ? session.repo : worktree,
  );
}
