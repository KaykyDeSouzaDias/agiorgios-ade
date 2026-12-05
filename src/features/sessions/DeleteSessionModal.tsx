import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { t } from "@/lib/i18n";
import type { Session } from "@/lib/store";
import { deleteSessionFlow } from "./lifecycle";

/** Delete confirmation: only the session record goes; the branch stays in the repository. */
export function DeleteSessionModal({
  session,
  onClose,
}: {
  session: Session;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    const result = await deleteSessionFlow(session);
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
      title={t("sessions.delete.title", { name: session.name })}
      description={t("sessions.delete.description")}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t("ui.cancel")}
          </Button>
          <Button variant="brand" disabled={busy} onClick={() => void remove()}>
            {t("sessions.delete.submit")}
          </Button>
        </>
      }
    >
      {error ? (
        <p role="alert" className="text-nav text-danger">
          {error}
        </p>
      ) : (
        <p className="text-nav text-fog">{t("sessions.delete.body", { branch: session.branch })}</p>
      )}
    </Modal>
  );
}
