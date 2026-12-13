import { lazy, Suspense } from "react";
import { PageHeader } from "@/features/shell/PageHeader";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { paneTitle } from "@/features/terminals/paneTitle";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { mosaicPanes, RECOMMENDED_PANES } from "./mosaicPanes";

const PaneDock = lazy(() =>
  import("@/features/terminals/PaneDock").then((m) => ({ default: m.PaneDock })),
);

/**
 * Every running terminal of every active session at once, as dockable panels the user can move and
 * resize; the line under each tab opens the pane's session.
 */
export function MosaicPage() {
  const sessions = useSessionsStore((s) => s.sessions);
  const bySession = useTerminalsStore((s) => s.bySession);
  const openTabs = useSessionsStore((s) => s.openTabs);
  const select = useSessionsStore((s) => s.select);
  const setActive = useWorkspacesStore((s) => s.setActive);
  const panes = mosaicPanes(sessions, bySession, openTabs);
  const idle = sessions.filter(
    (s) => s.status === "active" && openTabs.includes(s.id) && !bySession[s.id],
  ).length;

  function open(paneId: string) {
    const found = panes.find((p) => p.pane.id === paneId);
    if (!found) return;
    setActive(found.session.workspaceId);
    select(found.session.id);
  }

  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)]">
      <PageHeader
        title={t("mosaic.title")}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span
              className={cn(
                "text-mono tabular-nums",
                panes.length > RECOMMENDED_PANES && "text-warn",
              )}
            >
              {t("mosaic.count", { count: panes.length, max: RECOMMENDED_PANES })}
            </span>
            {idle > 0 && <span>{t("mosaic.idle", { count: idle })}</span>}
          </span>
        }
      />
      <div className="min-h-0 bg-canvas">
        {panes.length > 0 && (
          <Suspense fallback={null}>
            <PaneDock
              layoutName="mosaic"
              columns={2}
              onOpenPane={open}
              panes={panes.map(({ pane, session }, index) => ({
                id: pane.id,
                title: `${session.name} · ${paneTitle(pane)}`,
                subtitle: `⎇ ${session.branch}`,
                badge: t("sessions.page.pty", { number: index + 1 }),
                resume: pane.resume,
              }))}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
