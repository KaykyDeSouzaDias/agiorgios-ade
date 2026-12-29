import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { t } from "@/lib/i18n";

/** Shown in place of the form when the session opened but something was left out. */
export function NewSessionWarning({ warning, onClose }: { warning: string; onClose: () => void }) {
  return (
    <Modal
      title={t("sessions.new.doneTitle")}
      onClose={onClose}
      footer={<Button onClick={onClose}>{t("ui.modal.close")}</Button>}
    >
      <p role="alert" className="text-nav text-warn break-words">
        {warning}
      </p>
    </Modal>
  );
}
