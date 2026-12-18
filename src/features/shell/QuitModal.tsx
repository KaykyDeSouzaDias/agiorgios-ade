import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { pendingCount, useSaveQueueStore } from "@/features/sessions/saveQueue.store";
import { destroyWindow } from "@/lib/appWindow";
import { t } from "@/lib/i18n";

/** Asked when the window is closed while saves are queued: leaving interrupts them. */
export function QuitModal({ onClose }: { onClose: () => void }) {
  const count = useSaveQueueStore((s) => pendingCount(s.jobs));

  return (
    <Modal
      variant="alert"
      title={t("shell.quit.title")}
      description={t("shell.quit.body", { count })}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("shell.quit.wait")}
          </Button>
          <Button variant="brand" onClick={() => void destroyWindow()}>
            {t("shell.quit.submit")}
          </Button>
        </>
      }
    />
  );
}
