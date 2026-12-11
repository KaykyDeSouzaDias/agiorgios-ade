import { lazy, Suspense } from "react";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { useTerminalsStore, type PaneKind } from "@/features/terminals/terminals.store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { mosaicPanes, RECOMMENDED_PANES } from "./mosaicPanes";

const PaneDock = lazy(() =>
  import("@/features/terminals/PaneDock").then((m) => ({ default: m.PaneDock })),
);

const KIND: Record<PaneKind, "mosaic.kind.claude" | "mosaic.kind.shell" | "mosaic.kind.extra"> = {
  claude: "mosaic.kind.claude",
  shell: "mosaic.kind.shell",
  extra: "mosaic.kind.extra",
};

/**
 * Every running terminal of every active session at once, as dockable panels the user can move and
 * resize; the line under each tab opens the pane's session.
 */
export function MosaicPage() {
  const sessions = useSessionsStore((s) => s.sessions);
  const bySession = useTerminalsStore((s) => s.bySession);
  const select = useSessionsStore((s) => s.select);
  const setActive = useWorkspacesStore((s) => s.setActive);
  const panes = mosaicPanes(sessions, bySession);
  const idle = sessions.filter((s) => s.status === "active" && !bySession[s.id]).length;

  function open(paneId: string) {
    const found = panes.find((p) => p.pane.id === paneId);
    if (!found) return;
    setActive(found.session.workspaceId);
    select(found.session.id);
  }

  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_auto_minmax(0,1fr)] gap-2 p-2">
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
      <div>
        {idle > 0 && <p className="text-caption text-fog">{t("mosaic.idle", { count: idle })}</p>}
      </div>
      {panes.length > 0 && (
        <Suspense fallback={null}>
          <PaneDock
            layoutName="mosaic"
            columns={2}
            onOpenPane={open}
            panes={panes.map(({ pane, session }) => ({
              id: pane.id,
              title: `${session.name} · ${t(KIND[pane.kind])}`,
              subtitle: `⎇ ${session.branch}`,
            }))}
          />
        </Suspense>
      )}
    </div>
  );
}
