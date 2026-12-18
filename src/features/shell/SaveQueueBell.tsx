import { Bell, Check, LoaderCircle, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { unreadCount, useSaveQueueStore, type SaveJob } from "@/features/sessions/saveQueue.store";
import { t } from "@/lib/i18n";
import { revealSessionFolder } from "@/lib/system";

function JobIcon({ status }: { status: SaveJob["status"] }) {
  if (status === "done") return <Check aria-hidden="true" size={16} className="text-ok" />;
  if (status === "failed")
    return <TriangleAlert aria-hidden="true" size={16} className="text-danger" />;
  return <LoaderCircle aria-hidden="true" size={16} className="animate-spin text-fog" />;
}

function statusText(job: SaveJob): string {
  if (job.status === "queued") return t("sessions.queue.queued");
  if (job.status === "saving") return t("sessions.save.saving");
  if (job.status === "done") return t("sessions.queue.done");
  return job.message ?? t("sessions.queue.failed");
}

function JobRow({ job }: { job: SaveJob }) {
  const [revealFailed, setRevealFailed] = useState(false);
  const leftovers = job.leftovers ?? [];

  async function openFolder() {
    try {
      await revealSessionFolder(job.session.id);
      setRevealFailed(false);
    } catch {
      setRevealFailed(true);
    }
  }

  return (
    <li className="flex items-start gap-1 rounded-sm px-1 py-0.5">
      <span className="mt-0.5">
        <JobIcon status={job.status} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-nav">{job.session.name}</p>
        <p
          className={job.status === "failed" ? "text-caption text-danger" : "text-caption text-fog"}
        >
          {statusText(job)}
        </p>
        {leftovers.length > 0 && (
          <>
            <p className="text-caption text-fog">
              {t("sessions.save.leftoversHelp", { path: job.worktree })}
            </p>
            <ul className="text-mono text-fog">
              {leftovers.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
            <div>
              <Button variant="secondary" onClick={() => void openFolder()}>
                {t("sessions.save.openFolder")}
              </Button>
            </div>
            {revealFailed && (
              <p className="text-caption text-danger">
                {t("errors.save.reveal", { path: job.worktree })}
              </p>
            )}
          </>
        )}
      </div>
    </li>
  );
}

/** The bell beside the window controls: a menu with the save queue and a badge for what is new. */
export function SaveQueueBell() {
  const jobs = useSaveQueueStore((s) => s.jobs);
  const markSeen = useSaveQueueStore((s) => s.markSeen);
  const clearFinished = useSaveQueueStore((s) => s.clearFinished);
  const unread = unreadCount(jobs);
  const hasFinished = jobs.some((j) => j.status === "done" || j.status === "failed");

  return (
    <DropdownMenu onOpenChange={(open) => open && markSeen()}>
      <Tooltip content={t("sessions.queue.bell")}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="chrome"
            className="relative"
            aria-label={
              unread > 0 ? `${t("sessions.queue.bell")} (${unread})` : t("sessions.queue.bell")
            }
          >
            <Bell aria-hidden="true" size={16} />
            {unread > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-0.5 top-0.5 flex min-w-1 items-center justify-center rounded-pill bg-primary px-0.5 text-micro text-on-primary"
              >
                {unread}
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent className="w-[320px] p-1">
        <div className="flex items-center justify-between px-1 pb-0.5">
          <h2 className="text-nav">{t("sessions.queue.title")}</h2>
          {hasFinished && (
            <button
              type="button"
              onClick={clearFinished}
              className="cursor-pointer text-caption text-signal hover:underline"
            >
              {t("sessions.queue.clear")}
            </button>
          )}
        </div>
        {jobs.length === 0 ? (
          <p className="px-1 py-0.5 text-caption text-fog">{t("sessions.queue.empty")}</p>
        ) : (
          <ul className="scrollbar-minimal flex max-h-[320px] flex-col overflow-y-auto">
            {jobs.map((job) => (
              <JobRow key={job.session.id} job={job} />
            ))}
          </ul>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
