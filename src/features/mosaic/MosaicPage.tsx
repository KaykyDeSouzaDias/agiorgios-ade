import { lazy, Suspense } from "react";
import { useConversationsStore } from "@/features/conversations/conversations.store";
import { PageHeader } from "@/features/shell/PageHeader";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { paneTitle } from "@/features/terminals/paneTitle";
import type { Pane } from "@/features/terminals/terminals.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { mosaicPanes, RECOMMENDED_PANES } from "./mosaicPanes";

/** A conversation has no worktree to name: its shell is just "Shell". */
function titleOf(pane: Pane, kind: "session" | "conversation"): string {
  if (kind === "session") return paneTitle(pane);
  return pane.kind === "claude" ? t("sessions.page.claude") : t("conversations.page.shell");
}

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
  const conversations = useConversationsStore((s) => s.conversations);
  const panes = mosaicPanes(sessions, bySession, openTabs, conversations);
  const idle =
    sessions.filter((s) => s.status === "active" && openTabs.includes(s.id) && !bySession[s.id])
      .length + conversations.filter((c) => openTabs.includes(c.id) && !bySession[c.id]).length;

  function open(paneId: string) {
    const found = panes.find((p) => p.pane.id === paneId);
    if (!found) return;
    if (found.owner.workspaceId) setActive(found.owner.workspaceId);
    select(found.owner.id);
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
              panes={panes.map(({ pane, owner }, index) => ({
                id: pane.id,
                title: `${owner.name} · ${titleOf(pane, owner.kind)}`,
                subtitle: owner.subtitle,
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
