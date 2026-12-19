import { discoverFor } from "@/features/sessions/discoverConversations";
import { findOwner } from "@/features/sessions/owners";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { terminalSnapshot } from "@/features/sessions/snapshot";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { conversationConvert } from "@/lib/conversationConvert";
import { isFunnelError } from "@/lib/funnel";
import { describeFunnelError } from "@/lib/funnelErrors";
import { t } from "@/lib/i18n";
import {
  convertConversation,
  isStoreError,
  updateConversation,
  type Conversation,
  type Session,
  type Workspace,
} from "@/lib/store";
import { describeStoreError } from "@/lib/storeErrors";
import { useConversationsStore } from "./conversations.store";

export interface ConvertInput {
  conversation: Conversation;
  workspace: Workspace;
  base: string;
  branch: string;
  /** Empty means "use the conversation's name". */
  name: string;
  createInitialCommit: boolean;
}

export type ConvertOutcome =
  /** `warning`: the session exists but the folder's changes are still in a stash. */
  { ok: true; session: Session; warning?: string } | { ok: false; message: string };

function describe(error: unknown): string {
  if (isFunnelError(error)) return describeFunnelError(error);
  return isStoreError(error) ? describeStoreError(error) : String(error);
}

/**
 * "Move to a session" (ADR 0017): close the conversation's terminals, give the repository a branch and
 * a worktree with the folder's changes, then swap the record for a session that carries the terminals,
 * their layout and the Claude ids. A failure before the swap leaves the conversation as it was.
 */
export async function convertConversationFlow(input: ConvertInput): Promise<ConvertOutcome> {
  const { conversation, workspace, base, branch } = input;
  const terminals = useTerminalsStore.getState();
  // Held, or the page would start fresh terminals in the folder whose files are about to move.
  terminals.hold(conversation.id);
  let worktree = "";
  try {
    const known = findOwner(conversation.id)?.conversations ?? conversation.conversations;
    const found = await discoverFor(conversation.id, known, () => conversation.folder);
    // What the terminals looked like, written to the record the session will inherit.
    await persistSnapshot(conversation, found.length > known.length ? found : undefined);
    await terminals.close(conversation.id);
    const moved = await conversationConvert(conversation.id, {
      workspaceSlug: workspace.slug,
      base,
      branch,
      createInitialCommit: input.createInitialCommit,
    });
    worktree = moved.worktree;
    const session = await convertConversation(conversation.id, {
      workspaceId: workspace.id,
      name: input.name.trim() || conversation.name,
      repo: moved.repo,
      branch,
      baseBranch: base,
      subdir: moved.subdir,
    });
    useConversationsStore.getState().remove(conversation.id);
    useSessionsStore.getState().closeTab(conversation.id);
    useSessionsStore.getState().add(session);
    const warning =
      moved.stash.kind === "kept"
        ? t("conversations.convert.stashKept", { name: moved.stash.name })
        : undefined;
    return { ok: true, session, warning };
  } catch (error) {
    const message =
      worktree === ""
        ? describe(error)
        : t("sessions.new.storeFailed", { path: worktree, message: describe(error) });
    return { ok: false, message };
  } finally {
    // After a failure the conversation's terminals start again from the record; after success there
    // is nothing left to hold.
    terminals.release(conversation.id);
  }
}

async function persistSnapshot(
  conversation: Conversation,
  conversations?: Conversation["conversations"],
): Promise<void> {
  const patch = {
    ...terminalSnapshot(conversation.id),
    ...(conversations ? { conversations } : {}),
  };
  if (Object.keys(patch).length === 0) return;
  useConversationsStore.getState().replace(await updateConversation(conversation.id, patch));
}
