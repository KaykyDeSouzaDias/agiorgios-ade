import { Toast } from "@/components/ui/toast";
import { jobName, useQueueStore, type QueueJob } from "@/features/sessions/queue.store";
import { t, type MessageKey } from "@/lib/i18n";

const MESSAGES: Record<QueueJob["kind"], { done: MessageKey; failed: MessageKey }> = {
  save: { done: "sessions.queue.toastDone", failed: "sessions.queue.toastFailed" },
  create: { done: "sessions.queue.toastCreated", failed: "sessions.queue.toastCreateFailed" },
};

/** Tells the user a background job finished (or failed), whatever page they are on. */
export function QueueToasts() {
  const jobs = useQueueStore((s) => s.jobs);
  const dismiss = useQueueStore((s) => s.dismissToast);
  const shown = jobs.filter((j) => j.toast);
  if (shown.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-2 z-50 flex flex-col gap-1">
      {shown.map((job) => {
        const failed = job.status === "failed";
        const warning = job.kind === "create" ? job.warning : undefined;
        return (
          <Toast
            key={job.id}
            tone={failed ? "danger" : "success"}
            // A warning is worth reading: it stays until the user closes it.
            duration={warning ? 0 : undefined}
            onDismiss={() => dismiss(job.id)}
          >
            {t(MESSAGES[job.kind][failed ? "failed" : "done"], { name: jobName(job) })}
            {warning && <p className="break-words text-caption text-warn">{warning}</p>}
          </Toast>
        );
      })}
    </div>
  );
}
