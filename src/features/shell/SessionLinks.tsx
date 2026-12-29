import { LoaderCircle, Lock } from "lucide-react";
import type { Session } from "@/lib/store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { OwnerDot } from "./JobDot";

interface SessionLinksProps {
  workspaceName: string;
  sessions: Session[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Sessions being saved: shown with a lock and not clickable until the save ends. */
  lockedIds?: ReadonlySet<string>;
  /** Sessions still in the queue: listed at the end, not clickable. */
  creating?: { id: string; name: string }[];
  /** Running terminals across sessions; the mosaic link shows only when there are some. */
  mosaic: { count: number; selected: boolean; onOpen: () => void };
}

/** The sessions of the open workspace, nested under it in the rail. Filled dot = active, hollow = saved. */
export function SessionLinks({
  workspaceName,
  sessions,
  selectedId,
  onSelect,
  lockedIds,
  creating = [],
  mosaic,
}: SessionLinksProps) {
  if (sessions.length === 0 && creating.length === 0) {
    return (
      <p className="ml-1.5 border-l border-edge py-0.5 pl-1.5 text-caption text-fog">
        {t("shell.rail.noSessions")}
      </p>
    );
  }
  return (
    <ul
      aria-label={t("shell.rail.sessionsOf", { name: workspaceName })}
      className="my-0.5 ml-1.5 flex flex-col gap-0.5 border-l border-edge pl-1.5"
    >
      {mosaic.count > 0 && (
        <li>
          <button
            type="button"
            aria-current={mosaic.selected ? "true" : undefined}
            onClick={mosaic.onOpen}
            className={cn(
              "flex w-full cursor-pointer items-center gap-1 rounded-sm px-1 py-0.5 text-left text-caption",
              mosaic.selected ? "bg-surface text-ink" : "text-fog hover:bg-edge hover:text-ink",
            )}
          >
            {t("mosaic.tab", { count: mosaic.count })}
          </button>
        </li>
      )}
      {sessions.map((session) => {
        const locked = lockedIds?.has(session.id) ?? false;
        const selected = session.id === selectedId && !locked;
        return (
          <li key={session.id}>
            <button
              type="button"
              aria-current={selected ? "true" : undefined}
              disabled={locked}
              title={locked ? t("sessions.queue.locked") : undefined}
              onClick={() => onSelect(session.id)}
              className={cn(
                "flex w-full cursor-pointer items-center gap-1 rounded-sm px-1 py-0.5 text-left text-caption disabled:cursor-not-allowed disabled:opacity-60",
                selected ? "bg-surface text-ink" : "text-fog hover:bg-edge hover:text-ink",
                locked && "hover:bg-transparent hover:text-fog",
              )}
            >
              {locked ? (
                <Lock aria-hidden="true" size={12} className="shrink-0" />
              ) : (
                <OwnerDot id={session.id} status={session.status} />
              )}
              <span className="truncate">{session.name}</span>
            </button>
          </li>
        );
      })}
      {creating.map((job) => (
        <li
          key={job.id}
          title={t("sessions.queue.creating")}
          className="flex items-center gap-1 px-1 py-0.5 text-caption text-fog opacity-60"
        >
          <LoaderCircle aria-hidden="true" size={12} className="shrink-0 animate-spin" />
          <span className="truncate">{job.name}</span>
          <span className="sr-only">{t("sessions.queue.creating")}</span>
        </li>
      ))}
    </ul>
  );
}
