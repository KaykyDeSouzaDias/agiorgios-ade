import { NewSessionModal } from "@/features/sessions/NewSessionModal";
import { EditWorkspaceModal } from "@/features/workspaces/EditWorkspaceModal";
import { NewWorkspaceModal } from "@/features/workspaces/NewWorkspaceModal";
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

  if (modal?.kind === "newSession" && sessionWorkspace) {
    return (
      <NewSessionModal workspace={sessionWorkspace} initialRepo={modal.repo} onClose={close} />
    );
  }
  if (modal?.kind === "newWorkspace") return <NewWorkspaceModal onClose={close} />;
  if (editing) return <EditWorkspaceModal workspace={editing} onClose={close} />;
  return null;
}
