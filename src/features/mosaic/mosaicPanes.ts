import type { Pane } from "@/features/terminals/terminals.store";
import type { Conversation, Session } from "@/lib/store";

/** Whose terminal a mosaic panel is: a session, or a conversation in a plain folder (ADR 0017). */
interface MosaicOwner {
  id: string;
  kind: "session" | "conversation";
  name: string;
  /** The line under the panel's tab: `⎇ branch` for a session, the folder for a conversation. */
  subtitle: string;
  /** The workspace to open with it; a conversation belongs to none. */
  workspaceId: string | null;
  createdAt: number;
}

export interface MosaicPane {
  pane: Pane;
  owner: MosaicOwner;
}

/** Panes the mosaic recommends staying under; past it the card count turns into a warning. */
export const RECOMMENDED_PANES = 10;

function sessionOwner(session: Session): MosaicOwner {
  return {
    id: session.id,
    kind: "session",
    name: session.name,
    subtitle: `⎇ ${session.branch}`,
    workspaceId: session.workspaceId,
    createdAt: session.createdAt,
  };
}

function conversationOwner(conversation: Conversation): MosaicOwner {
  return {
    id: conversation.id,
    kind: "conversation",
    name: conversation.name,
    subtitle: conversation.folder,
    workspaceId: null,
    createdAt: conversation.createdAt,
  };
}

/**
 * Every running terminal of every active session and every conversation whose tab is open (closing a
 * tab takes its terminals out of the mosaic; with no tab open there is nothing to show), grouped by
 * owner in the order they were created (Claude first, then the shell). One whose terminals were never
 * started in this run has none to show.
 */
export function mosaicPanes(
  sessions: Session[],
  bySession: Record<string, Pane[] | undefined>,
  openTabs: string[],
  conversations: Conversation[] = [],
): MosaicPane[] {
  const owners = [
    ...sessions.filter((session) => session.status === "active").map(sessionOwner),
    ...conversations.map(conversationOwner),
  ];
  return owners
    .sort((a, b) => a.createdAt - b.createdAt)
    .filter((owner) => openTabs.includes(owner.id))
    .flatMap((owner) => (bySession[owner.id] ?? []).map((pane) => ({ pane, owner })));
}
