import { QuitModal } from "./QuitModal";
import { CleanupModal } from "@/features/cleanup/CleanupModal";
import { ConvertModal } from "@/features/conversations/ConvertModal";
import { DeleteConversationModal } from "@/features/conversations/DeleteConversationModal";
import { useConversationsStore } from "@/features/conversations/conversations.store";
import { DeleteSessionModal } from "@/features/sessions/DeleteSessionModal";
import { NewSessionModal } from "@/features/sessions/NewSessionModal";
import { EditWorkspaceModal } from "@/features/workspaces/EditWorkspaceModal";
import { NewWorkspaceModal } from "@/features/workspaces/NewWorkspaceModal";
import { SaveSessionModal } from "@/features/sessions/SaveSessionModal";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { useModalStore } from "./modal.store";

/** Renders whichever dialog the modal store says is open. */
export function ModalHost() {
  const modal = useModalStore((s) => s.modal);
  const close = useModalStore((s) => s.close);
  const editing = useWorkspacesStore((s) =>
    modal?.kind === "editWorkspace" ? s.workspaces.find((w) => w.id === modal.id) : undefined,
  );

  const sessionWorkspace = useWorkspacesStore((s) =>
    modal?.kind === "newSession" ? s.workspaces.find((w) => w.id === modal.workspaceId) : undefined,
  );

  const target = useSessionsStore((s) =>
    modal?.kind === "saveSession" || modal?.kind === "deleteSession"
      ? s.sessions.find((x) => x.id === modal.sessionId)
      : undefined,
  );

  const conversation = useConversationsStore((s) =>
    modal?.kind === "deleteConversation" || modal?.kind === "convertConversation"
      ? s.conversations.find((x) => x.id === modal.conversationId)
      : undefined,
  );

  if (conversation && modal?.kind === "convertConversation") {
    return <ConvertModal conversation={conversation} onClose={close} />;
  }
  if (conversation) return <DeleteConversationModal conversation={conversation} onClose={close} />;
  if (target && modal?.kind === "saveSession")
    return <SaveSessionModal session={target} onClose={close} />;
  if (target && modal?.kind === "deleteSession") {
    return <DeleteSessionModal session={target} onClose={close} />;
  }
  if (modal?.kind === "newSession" && sessionWorkspace) {
    return (
      <NewSessionModal
        workspace={sessionWorkspace}
        initialRepo={modal.repo}
        draft={modal.draft}
        onClose={close}
      />
    );
  }
  if (modal?.kind === "quit") return <QuitModal onClose={close} />;
  if (modal?.kind === "cleanup") return <CleanupModal onClose={close} />;
  if (modal?.kind === "newWorkspace") return <NewWorkspaceModal onClose={close} />;
  if (editing) return <EditWorkspaceModal workspace={editing} onClose={close} />;
  return null;
}
