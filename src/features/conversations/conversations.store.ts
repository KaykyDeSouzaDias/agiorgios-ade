import { create } from "zustand";
import { loadStore, type Conversation } from "@/lib/store";

interface ConversationsState {
  /** Every conversation, as the backend stores them (their tabs live in the sessions store). */
  conversations: Conversation[];
  load: () => Promise<void>;
  /** A conversation that was just created. */
  add: (conversation: Conversation) => void;
  /** The backend returned a newer copy. */
  replace: (conversation: Conversation) => void;
  remove: (id: string) => void;
}

export const useConversationsStore = create<ConversationsState>((set) => ({
  conversations: [],

  load: async () => {
    try {
      set({ conversations: (await loadStore()).conversations });
    } catch {
      // The workspaces store already reports a failed read; the rail just shows none.
    }
  },

  add: (conversation) => set((s) => ({ conversations: [...s.conversations, conversation] })),

  replace: (conversation) =>
    set((s) => ({
      conversations: s.conversations.map((c) => (c.id === conversation.id ? conversation : c)),
    })),

  remove: (id) => set((s) => ({ conversations: s.conversations.filter((c) => c.id !== id) })),
}));
