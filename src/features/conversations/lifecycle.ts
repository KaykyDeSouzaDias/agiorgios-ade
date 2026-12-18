import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { t } from "@/lib/i18n";
import { pickFolder } from "@/lib/dialog";
import {
  createConversation,
  deleteConversation,
  isStoreError,
  type Conversation,
} from "@/lib/store";
import { describeStoreError } from "@/lib/storeErrors";
import { useConversationsStore } from "./conversations.store";

export type ConversationResult =
  | { ok: true; conversation?: Conversation }
  /** `cancelled`: the user closed the folder picker; nothing to report. */
  | { ok: false; cancelled?: boolean; message: string };

function describe(error: unknown): string {
  return isStoreError(error) ? describeStoreError(error) : String(error);
}

/** Asks for a folder, records the conversation and opens it in a tab. */
export async function startConversation(): Promise<ConversationResult> {
  try {
    const folder = await pickFolder(t("conversations.pick"));
    if (!folder) return { ok: false, cancelled: true, message: "" };
    const conversation = await createConversation({ folder });
    useConversationsStore.getState().add(conversation);
    useSessionsStore.getState().select(conversation.id);
    return { ok: true, conversation };
  } catch (error) {
    return { ok: false, message: describe(error) };
  }
}

/** Closes the terminals and forgets the conversation. The folder and its files are never touched. */
export async function deleteConversationFlow(
  conversation: Conversation,
): Promise<ConversationResult> {
  const terminals = useTerminalsStore.getState();
  // Held while the record goes, so the page cannot start fresh terminals meanwhile.
  terminals.hold(conversation.id);
  try {
    await terminals.close(conversation.id);
    await deleteConversation(conversation.id);
  } catch (error) {
    terminals.release(conversation.id);
    return { ok: false, message: describe(error) };
  }
  terminals.release(conversation.id);
  useConversationsStore.getState().remove(conversation.id);
  useSessionsStore.getState().closeTab(conversation.id);
  return { ok: true };
}
