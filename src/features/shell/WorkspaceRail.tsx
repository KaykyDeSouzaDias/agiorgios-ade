import { House, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { mosaicPanes } from "@/features/mosaic/mosaicPanes";
import { sessionsOfWorkspace, useSessionsStore } from "@/features/sessions/sessions.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useModalStore } from "./modal.store";
import { SessionLinks } from "./SessionLinks";

/**
 * Left rail, flush with the title bar and status bar: Início, the workspace list and Nova sessão.
 * The open workspace stays selected whether its own page or one of its sessions is showing, and
 * lists its sessions underneath so the user can jump to one or back to the workspace page.
 */
export function WorkspaceRail() {
  const workspaces = useWorkspacesStore((s) => s.workspaces);
  const activeId = useWorkspacesStore((s) => s.activeId);
  const setActive = useWorkspacesStore((s) => s.setActive);
  const sessions = useSessionsStore((s) => s.sessions);
  const selectedId = useSessionsStore((s) => s.selectedId);
  const select = useSessionsStore((s) => s.select);
  const mosaic = useSessionsStore((s) => s.mosaic);
  const showMosaic = useSessionsStore((s) => s.showMosaic);
  const bySession = useTerminalsStore((s) => s.bySession);
  const running = mosaicPanes(sessions, bySession).length;
  const openModal = useModalStore((s) => s.open);

  const open = (id: string | null) => {
    setActive(id);
    select(null);
  };

  return (
    <Panel
      as="nav"
      tone="surface"
      aria-label={t("shell.rail.label")}
      className="flex flex-col justify-between gap-2 border-r border-edge"
    >
      <div className="flex flex-col gap-2">
        <Button
          variant="nav"
          aria-current={activeId === null ? "page" : undefined}
          onClick={() => open(null)}
        >
          <House aria-hidden="true" size={16} className="text-signal" />
          {t("shell.rail.home")}
        </Button>

        <div className="flex items-center justify-between gap-1 border-t border-edge pt-1">
          <h2 className="text-nav">{t("shell.rail.label")}</h2>
          <Button
            variant="icon"
            aria-label={t("shell.rail.newWorkspace")}
            onClick={() => openModal({ kind: "newWorkspace" })}
          >
            <Plus aria-hidden="true" size={16} />
          </Button>
        </div>

        {workspaces.length === 0 ? (
          <div className="border-y border-edge py-2">
            <p className="text-nav text-fog">{t("shell.rail.empty")}</p>
          </div>
        ) : (
          <ul aria-label={t("shell.rail.list")} className="flex flex-col gap-0.5">
            {workspaces.map((workspace) => {
              const own = sessionsOfWorkspace(sessions, workspace.id);
              const current = workspace.id === activeId;
              return (
                <li key={workspace.id} className="flex flex-col">
                  <div className="flex items-center gap-0.5">
                    <Button
                      variant="nav"
                      className="min-w-0 flex-1 justify-between"
                      aria-current={current ? "page" : undefined}
                      onClick={() => open(workspace.id)}
                    >
                      <span className="truncate">{workspace.name}</span>
                      <span
                        className={cn(
                          "text-mono tabular-nums",
                          current ? "text-signal" : "text-fog",
                        )}
                      >
                        {own.length}
                      </span>
                    </Button>
                    <Button
                      variant="chrome"
                      className="shrink-0"
                      aria-label={t("workspaces.edit.open", { name: workspace.name })}
                      onClick={() => openModal({ kind: "editWorkspace", id: workspace.id })}
                    >
                      <Pencil aria-hidden="true" size={14} />
                    </Button>
                  </div>
                  {current && (
                    <SessionLinks
                      workspaceName={workspace.name}
                      sessions={own}
                      selectedId={selectedId}
                      onSelect={select}
                      mosaic={{ count: running, selected: mosaic, onOpen: showMosaic }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <Button
          disabled={activeId === null}
          className="w-full"
          onClick={() => activeId && openModal({ kind: "newSession", workspaceId: activeId })}
        >
          <Plus aria-hidden="true" size={16} />
          {t("shell.rail.newSession")}
        </Button>
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => openModal({ kind: "cleanup" })}
        >
          {t("cleanup.open")}
        </Button>
      </div>
    </Panel>
  );
}
