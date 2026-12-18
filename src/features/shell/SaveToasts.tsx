import { Toast } from "@/components/ui/toast";
import { useSaveQueueStore } from "@/features/sessions/saveQueue.store";
import { t } from "@/lib/i18n";

/** Tells the user a background save finished (or failed), whatever page they are on. */
export function SaveToasts() {
  const jobs = useSaveQueueStore((s) => s.jobs);
  const dismiss = useSaveQueueStore((s) => s.dismissToast);
  const shown = jobs.filter((j) => j.toast);
  if (shown.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-2 z-50 flex flex-col gap-1">
      {shown.map((job) => (
        <Toast
          key={job.session.id}
          tone={job.status === "failed" ? "danger" : "success"}
          onDismiss={() => dismiss(job.session.id)}
        >
          {t(job.status === "failed" ? "sessions.queue.toastFailed" : "sessions.queue.toastDone", {
            name: job.session.name,
          })}
        </Toast>
      ))}
    </div>
  );
}
