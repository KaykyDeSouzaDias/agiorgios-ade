import { useConversationsStore } from "@/features/conversations/conversations.store";
import {
  updateConversation,
  updateSession,
  type ConversationRef,
  type PaneRef,
  type SessionPatch,
} from "@/lib/store";
import { useSessionsStore } from "./sessions.store";

/** What the app writes back about a terminal owner: its terminals, their arrangement and Claude ids. */
export type TerminalPatch = Pick<SessionPatch, "panes" | "layout" | "conversations">;

/**
 * Whoever owns a set of terminals: a session or a conversation in a plain folder. Both keep the same
 * three things (panes, layout, Claude ids), so autosave and the conversation recorder serve both.
 */
export interface TerminalOwner {
  /** A saved session has no terminals to track; a conversation is always open. */
  active: boolean;
  panes: PaneRef[];
  layout: string;
  conversations: ConversationRef[];
  persist: (patch: TerminalPatch) => Promise<void>;
}

export function findOwner(id: string): TerminalOwner | undefined {
  const session = useSessionsStore.getState().sessions.find((s) => s.id === id);
  if (session) {
    return {
      active: session.status === "active",
      panes: session.panes,
      layout: session.layout,
      conversations: session.conversations,
      persist: async (patch) => {
        useSessionsStore.getState().replace(await updateSession(id, patch));
      },
    };
  }
  const conversation = useConversationsStore.getState().conversations.find((c) => c.id === id);
  if (!conversation) return undefined;
  return {
    active: true,
    panes: conversation.panes,
    layout: conversation.layout,
    conversations: conversation.conversations,
    persist: async (patch) => {
      useConversationsStore.getState().replace(await updateConversation(id, patch));
    },
  };
}
