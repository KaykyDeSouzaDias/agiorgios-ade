import { create } from "zustand";
import type { CreateRequest } from "@/features/sessions/queue.store";

/** Which dialog is open. One at a time; later slices add their own kinds. */
type ModalState =
  | { kind: "newWorkspace" }
  | { kind: "editWorkspace"; id: string }
  /** `repo` preselects one of the workspace's presets; `draft` refills a creation that failed. */
  | { kind: "newSession"; workspaceId: string; repo?: string; draft?: CreateRequest }
  | { kind: "saveSession"; sessionId: string }
  | { kind: "cleanup" }
  /** The window was asked to close while saves were still running. */
  | { kind: "quit" }
  | { kind: "deleteSession"; sessionId: string }
  | { kind: "deleteConversation"; conversationId: string }
  /** Move a conversation's folder (now a git repository) into a session. */
  | { kind: "convertConversation"; conversationId: string }
  | null;

interface ModalStore {
  modal: ModalState;
  open: (modal: NonNullable<ModalState>) => void;
  close: () => void;
}

export const useModalStore = create<ModalStore>((set) => ({
  modal: null,
  open: (modal) => set({ modal }),
  close: () => set({ modal: null }),
}));
