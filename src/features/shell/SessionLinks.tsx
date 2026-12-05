import type { Session } from "@/lib/store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface SessionLinksProps {
  workspaceName: string;
  sessions: Session[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Running terminals across sessions; the mosaic link shows only when there are some. */
  mosaic: { count: number; selected: boolean; onOpen: () => void };
}

/** The sessions of the open workspace, nested under it in the rail. Filled dot = active, hollow = saved. */
export function SessionLinks({
  workspaceName,
  sessions,
  selectedId,
  onSelect,
  mosaic,
}: SessionLinksProps) {
  if (sessions.length === 0) {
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
              "flex w-full cursor-pointer items-center gap-1 rounded-sm border px-1.5 py-0.5 text-left text-caption",
              mosaic.selected
                ? "border-edge-strong bg-canvas text-ink"
                : "border-transparent text-fog hover:text-ink",
            )}
          >
            {t("mosaic.tab", { count: mosaic.count })}
          </button>
        </li>
      )}
      {sessions.map((session) => {
        const selected = session.id === selectedId;
        return (
          <li key={session.id}>
            <button
              type="button"
              aria-current={selected ? "true" : undefined}
              onClick={() => onSelect(session.id)}
              className={cn(
                "flex w-full cursor-pointer items-center gap-1 rounded-sm border px-1.5 py-0.5 text-left text-caption",
                selected
                  ? "border-edge-strong bg-canvas text-ink"
                  : "border-transparent text-fog hover:text-ink",
              )}
            >
              <span
                aria-hidden="true"
                data-status={session.status}
                className={cn(
                  "size-1 shrink-0 rounded-pill",
                  session.status === "active" ? "bg-ok" : "border border-fog",
                )}
              />
              <span className="truncate">{session.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
