import type { Pane } from "@/features/terminals/terminals.store";
import type { Session } from "@/lib/store";

export interface MosaicPane {
  pane: Pane;
  session: Session;
}

/** Panes the mosaic recommends staying under; past it the card count turns into a warning. */
export const RECOMMENDED_PANES = 10;

/**
 * Every running terminal of every active session whose tab is open (closing a tab takes its terminals out
 * of the mosaic; with no tab open there is nothing to show), grouped by session in the order the sessions were
 * created (Claude first, then the git shell). A session whose terminals were never started in this
 * run has none to show.
 */
export function mosaicPanes(
  sessions: Session[],
  bySession: Record<string, Pane[] | undefined>,
  openTabs: string[],
): MosaicPane[] {
  return [...sessions]
    .sort((a, b) => a.createdAt - b.createdAt)
    .filter((session) => session.status === "active" && openTabs.includes(session.id))
    .flatMap((session) => (bySession[session.id] ?? []).map((pane) => ({ pane, session })));
}
