import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { t } from "@/lib/i18n";
import type { Conversation } from "@/lib/store";
import { deleteConversationFlow } from "./lifecycle";

/** Delete confirmation: only the record goes; the folder and its files stay. */
export function DeleteConversationModal({
  conversation,
  onClose,
}: {
  conversation: Conversation;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    const result = await deleteConversationFlow(conversation);
    if (result.ok) {
      onClose();
      return;
    }
    setBusy(false);
    setError(result.message);
  }

  return (
    <Modal
      variant="alert"
      title={t("conversations.delete.title", { name: conversation.name })}
      description={t("conversations.delete.description")}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t("ui.cancel")}
          </Button>
          <Button variant="brand" disabled={busy} onClick={() => void remove()}>
            {t("conversations.delete.submit")}
          </Button>
        </>
      }
    >
      {error ? (
        <p role="alert" className="text-nav text-danger">
          {error}
        </p>
      ) : (
        <p className="text-mono text-fog">{conversation.folder}</p>
      )}
    </Modal>
  );
}
