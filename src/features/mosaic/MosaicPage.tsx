import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { TerminalHost } from "@/features/terminals/TerminalPane";
import { useTerminalsStore, type PaneKind } from "@/features/terminals/terminals.store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { mosaicPanes, RECOMMENDED_PANES } from "./mosaicPanes";

const KIND: Record<PaneKind, "mosaic.kind.claude" | "mosaic.kind.shell"> = {
  claude: "mosaic.kind.claude",
  shell: "mosaic.kind.shell",
};

/** Every running terminal of every active session at once, each card opening its session on click. */
export function MosaicPage() {
  const sessions = useSessionsStore((s) => s.sessions);
  const bySession = useTerminalsStore((s) => s.bySession);
  const select = useSessionsStore((s) => s.select);
  const setActive = useWorkspacesStore((s) => s.setActive);
  const panes = mosaicPanes(sessions, bySession);
  const idle = sessions.filter((s) => s.status === "active" && !bySession[s.id]).length;

  return (
    <div className="flex min-h-full flex-col gap-2 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-edge pb-1.5">
        <h1 className="text-feature">{t("mosaic.title")}</h1>
        <span
          className={cn(
            "text-mono tabular-nums",
            panes.length > RECOMMENDED_PANES ? "text-warn" : "text-fog",
          )}
        >
          {t("mosaic.count", { count: panes.length, max: RECOMMENDED_PANES })}
        </span>
      </div>
      {idle > 0 && <p className="text-caption text-fog">{t("mosaic.idle", { count: idle })}</p>}
      <div className="grid flex-1 auto-rows-[minmax(280px,1fr)] grid-cols-1 gap-2 xl:grid-cols-2">
        {panes.map(({ pane, session }) => (
          <section
            key={pane.id}
            aria-label={`${session.name} · ${t(KIND[pane.kind])}`}
            className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-card border border-edge bg-void"
          >
            <button
              type="button"
              title={t("mosaic.open", { name: session.name })}
              onClick={() => {
                setActive(session.workspaceId);
                select(session.id);
              }}
              className="flex items-center justify-between gap-2 border-b border-edge bg-canvas px-1.5 py-1 text-left hover:bg-surface"
            >
              <span className="flex min-w-0 items-center gap-1">
                <span aria-hidden="true" className="size-1 shrink-0 rounded-pill bg-ok" />
                <span className="truncate text-nav">{session.name}</span>
                <span className="shrink-0 rounded-pill border border-edge px-1 text-caption text-fog">
                  {t(KIND[pane.kind])}
                </span>
              </span>
              <span className="truncate text-mono text-fog">⎇ {session.branch}</span>
            </button>
            <TerminalHost paneId={pane.id} className="min-h-0 p-0.5" />
          </section>
        ))}
      </div>
    </div>
  );
}
