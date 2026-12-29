import { BrushCleaning, Folder, FolderOpen, House, Pencil, Plus } from "lucide-react";
import { useMemo, useState, type ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { SidebarNavItem } from "@/components/ui/sidebar-nav-item";
import { Tag } from "@/components/ui/tag";
import { Tooltip } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPoint,
} from "@/components/ui/dropdown-menu";
import { Panel } from "@/components/ui/panel";
import { useConversationsStore } from "@/features/conversations/conversations.store";
import { mosaicPanes } from "@/features/mosaic/mosaicPanes";
import {
  jobName,
  lockedSessionIds,
  pendingCreations,
  useQueueStore,
} from "@/features/sessions/queue.store";
import { sessionsOfWorkspace, useSessionsStore } from "@/features/sessions/sessions.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useModalStore } from "./modal.store";
import { ConversationLinks } from "./ConversationLinks";
import { WorkspaceDot } from "./JobDot";
import { SessionLinks } from "./SessionLinks";

/**
 * Left rail on the warm canvas, outside the work card: Início, the workspace list, Nova sessão and Limpeza.
 * Collapsed, it is a 56px column of icons (names move to aria-label and title).
 * The open workspace stays selected whether its own page or one of its sessions is showing, and
 * lists its sessions underneath so the user can jump to one or back to the workspace page.
 */
export function WorkspaceRail({ collapsed = false }: { collapsed?: boolean }) {
  const workspaces = useWorkspacesStore((s) => s.workspaces);
  const activeId = useWorkspacesStore((s) => s.activeId);
  const setActive = useWorkspacesStore((s) => s.setActive);
  const sessions = useSessionsStore((s) => s.sessions);
  const selectedId = useSessionsStore((s) => s.selectedId);
  const openTabs = useSessionsStore((s) => s.openTabs);
  const select = useSessionsStore((s) => s.select);
  const mosaic = useSessionsStore((s) => s.mosaic);
  const showMosaic = useSessionsStore((s) => s.showMosaic);
  const bySession = useTerminalsStore((s) => s.bySession);
  const conversations = useConversationsStore((s) => s.conversations);
  const running = mosaicPanes(sessions, bySession, openTabs, conversations).length;
  const openModal = useModalStore((s) => s.open);
  const jobs = useQueueStore((s) => s.jobs);
  const lockedIds = useMemo(() => lockedSessionIds(jobs), [jobs]);

  // Right-clicking a workspace opens its menu at the pointer.
  const [menu, setMenu] = useState<{ id: string; name: string; x: number; y: number } | null>(null);

  const open = (id: string | null) => {
    setActive(id);
    select(null);
  };

  /** Folded, an action has no text, so its name moves to a tooltip. */
  const hint = (label: string, node: ReactElement) =>
    collapsed ? (
      <Tooltip content={label} side="right">
        {node}
      </Tooltip>
    ) : (
      node
    );

  return (
    <Panel
      as="nav"
      tone="canvas"
      aria-label={t("shell.rail.label")}
      className="flex min-h-0 min-w-0 flex-col justify-between gap-2 overflow-y-auto px-0.5 py-1"
    >
      <div className="flex flex-col gap-2">
        <SidebarNavItem
          label={t("shell.rail.home")}
          collapsed={collapsed}
          aria-current={activeId === null ? "page" : undefined}
          onClick={() => open(null)}
          icon={
            <House
              aria-hidden="true"
              size={16}
              className={activeId === null ? "shrink-0 text-primary" : "shrink-0"}
            />
          }
        />

        <ConversationLinks collapsed={collapsed} />

        <div
          className={cn(
            "flex items-center gap-1 border-t border-edge pt-1",
            collapsed ? "justify-center" : "justify-between pl-1",
          )}
        >
          {!collapsed && <h2 className="text-caption text-fog">{t("shell.rail.label")}</h2>}
          <Tooltip content={t("shell.rail.newWorkspace")} side="right">
            <Button
              variant="chrome"
              aria-label={t("shell.rail.newWorkspace")}
              onClick={() => openModal({ kind: "newWorkspace" })}
            >
              <Plus aria-hidden="true" size={16} />
            </Button>
          </Tooltip>
        </div>

        {workspaces.length === 0 ? (
          !collapsed && (
            <div className="border-y border-edge py-2">
              <p className="text-nav text-fog">{t("shell.rail.empty")}</p>
            </div>
          )
        ) : (
          <ul aria-label={t("shell.rail.list")} className="flex flex-col gap-0.5">
            {workspaces.map((workspace) => {
              const own = sessionsOfWorkspace(sessions, workspace.id);
              const current = workspace.id === activeId;
              const WorkspaceIcon = current ? FolderOpen : Folder;
              return (
                <li key={workspace.id} className="flex flex-col">
                  <div className="flex items-center gap-0.5">
                    <SidebarNavItem
                      label={workspace.name}
                      collapsed={collapsed}
                      className="min-w-0 flex-1"
                      title={t("shell.rail.workspaceHint", {
                        name: workspace.name,
                        count: own.length,
                      })}
                      aria-current={current ? "page" : undefined}
                      onClick={() => open(workspace.id)}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        setMenu({
                          id: workspace.id,
                          name: workspace.name,
                          x: event.clientX,
                          y: event.clientY,
                        });
                      }}
                      icon={
                        <WorkspaceIcon
                          aria-hidden="true"
                          size={16}
                          className={cn("shrink-0", current && "text-primary")}
                        />
                      }
                      badge={
                        <span className="flex items-center gap-1">
                          {/* The open workspace lists its sessions below, each with its own dot. */}
                          {!current && <WorkspaceDot sessionIds={own.map((s) => s.id)} />}
                          <Tag
                            tone="mono"
                            className={cn(
                              "tabular-nums",
                              current && "border-primary bg-primary text-on-primary",
                            )}
                          >
                            {own.length}
                          </Tag>
                        </span>
                      }
                    />
                  </div>
                  {current && !collapsed && (
                    <SessionLinks
                      workspaceName={workspace.name}
                      sessions={own}
                      selectedId={selectedId}
                      onSelect={select}
                      lockedIds={lockedIds}
                      creating={pendingCreations(jobs)
                        .filter((j) => j.request.workspaceId === workspace.id)
                        .map((j) => ({ id: j.id, name: jobName(j) }))}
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
        {hint(
          t("shell.rail.newSession"),
          <Button
            disabled={activeId === null}
            className={cn("w-full", collapsed && "px-0")}
            aria-label={collapsed ? t("shell.rail.newSession") : undefined}
            onClick={() => activeId && openModal({ kind: "newSession", workspaceId: activeId })}
          >
            <Plus aria-hidden="true" size={16} />
            {!collapsed && t("shell.rail.newSession")}
          </Button>,
        )}
        {hint(
          t("cleanup.open"),
          <Button
            variant="secondary"
            className={cn("w-full", collapsed && "px-0")}
            aria-label={collapsed ? t("cleanup.open") : undefined}
            onClick={() => openModal({ kind: "cleanup" })}
          >
            <BrushCleaning aria-hidden="true" size={16} />
            {!collapsed && t("cleanup.open")}
          </Button>,
        )}
      </div>

      <DropdownMenu open={menu !== null} onOpenChange={(next) => !next && setMenu(null)}>
        {menu && <DropdownMenuPoint x={menu.x} y={menu.y} />}
        <DropdownMenuContent align="start">
          <DropdownMenuItem
            onSelect={() => menu && openModal({ kind: "editWorkspace", id: menu.id })}
          >
            <Pencil aria-hidden="true" size={16} />
            {t("workspaces.edit.open", { name: menu?.name ?? "" })}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </Panel>
  );
}
