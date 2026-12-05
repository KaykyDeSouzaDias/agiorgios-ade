import { NewWorkspaceModal } from "@/features/workspaces/NewWorkspaceModal";
import { useModalStore } from "./modal.store";

/** Renders whichever dialog the modal store says is open. */
export function ModalHost() {
  const modal = useModalStore((s) => s.modal);
  const close = useModalStore((s) => s.close);
  if (!modal) return null;
  return <NewWorkspaceModal onClose={close} />;
}
