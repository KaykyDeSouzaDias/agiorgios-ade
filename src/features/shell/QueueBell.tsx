import { Bell, Check, LoaderCircle, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { queueCreate } from "@/features/sessions/queue";
import {
  jobName,
  unreadCount,
  useQueueStore,
  type CreateJob,
  type QueueJob,
  type SaveJob,
} from "@/features/sessions/queue.store";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { t } from "@/lib/i18n";
import { revealSessionFolder } from "@/lib/system";
import { useModalStore } from "./modal.store";

function JobIcon({ status }: { status: QueueJob["status"] }) {
  if (status === "done") return <Check aria-hidden="true" size={16} className="text-ok" />;
  if (status === "failed")
    return <TriangleAlert aria-hidden="true" size={16} className="text-danger" />;
  return <LoaderCircle aria-hidden="true" size={16} className="animate-spin text-fog" />;
}

function statusText(job: QueueJob): string {
  const creating = job.kind === "create";
  if (job.status === "queued") return t("sessions.queue.queued");
  if (job.status === "running") {
    return t(creating ? "sessions.queue.creating" : "sessions.save.saving");
  }
  if (job.status === "done") return t(creating ? "sessions.queue.created" : "sessions.queue.done");
  return job.message ?? t("sessions.queue.failed");
}

/** Files a failed save could not delete, with a way to open their folder. */
function Leftovers({ job }: { job: SaveJob }) {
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

  if (leftovers.length === 0) return null;
  return (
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
  );
}

/** What can be done with a finished creation: open the session, or fix what stopped it. */
function CreateActions({ job, onLeave }: { job: CreateJob; onLeave: () => void }) {
  const setActive = useWorkspacesStore((s) => s.setActive);
  const select = useSessionsStore((s) => s.select);
  // Gone once the session is deleted: there is nothing left to open.
  const exists = useSessionsStore((s) => s.sessions.some((x) => x.id === job.session?.id));
  const openModal = useModalStore((s) => s.open);
  const { request, session } = job;

  function open(id: string) {
    setActive(request.workspaceId);
    select(id);
    onLeave();
  }

  function review() {
    openModal({ kind: "newSession", workspaceId: request.workspaceId, draft: request });
    onLeave();
  }

  if (job.status === "done" && session && exists) {
    return (
      <div>
        <Button variant="secondary" onClick={() => open(session.id)}>
          {t("sessions.queue.open")}
        </Button>
      </div>
    );
  }
  if (job.status !== "failed") return null;
  return (
    <div className="flex flex-wrap gap-1">
      {job.pullFailed && (
        <Button
          variant="secondary"
          onClick={() => queueCreate({ ...request, continueOnPullFailure: true })}
        >
          {t("sessions.new.useLocalBase")}
        </Button>
      )}
      <Button variant="secondary" onClick={review}>
        {t("sessions.queue.review")}
      </Button>
    </div>
  );
}

function JobRow({ job, onLeave }: { job: QueueJob; onLeave: () => void }) {
  return (
    <li className="flex items-start gap-1 rounded-sm px-1 py-0.5">
      <span className="mt-0.5">
        <JobIcon status={job.status} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-nav">{jobName(job)}</p>
        <p
          className={job.status === "failed" ? "text-caption text-danger" : "text-caption text-fog"}
        >
          {statusText(job)}
        </p>
        {job.kind === "create" && job.warning && (
          <p className="break-words text-caption text-warn">{job.warning}</p>
        )}
        {job.kind === "save" ? (
          <Leftovers job={job} />
        ) : (
          <CreateActions job={job} onLeave={onLeave} />
        )}
      </div>
    </li>
  );
}

/** The bell beside the window controls: a menu with the session queue and a badge for what is new. */
export function QueueBell() {
  const [open, setOpen] = useState(false);
  const jobs = useQueueStore((s) => s.jobs);
  const markSeen = useQueueStore((s) => s.markSeen);
  const clearFinished = useQueueStore((s) => s.clearFinished);
  const unread = unreadCount(jobs);
  const hasFinished = jobs.some((j) => j.status === "done" || j.status === "failed");

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) markSeen();
      }}
    >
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
              <JobRow key={job.id} job={job} onLeave={() => setOpen(false)} />
            ))}
          </ul>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
