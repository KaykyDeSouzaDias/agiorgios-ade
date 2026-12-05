import { House, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { t } from "@/lib/i18n";
import { useModalStore } from "./modal.store";

/** Left rail, flush with the title bar and status bar: Início, the workspace list and Nova sessão. */
export function WorkspaceRail() {
  const workspaces = useWorkspacesStore((s) => s.workspaces);
  const activeId = useWorkspacesStore((s) => s.activeId);
  const setActive = useWorkspacesStore((s) => s.setActive);
  const openModal = useModalStore((s) => s.open);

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
          onClick={() => setActive(null)}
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
            {workspaces.map((workspace) => (
              <li key={workspace.id} className="flex items-center gap-0.5">
                <Button
                  variant="nav"
                  className="min-w-0 flex-1"
                  aria-current={workspace.id === activeId ? "page" : undefined}
                  onClick={() => setActive(workspace.id)}
                >
                  <span className="truncate">{workspace.name}</span>
                </Button>
                <Button
                  variant="chrome"
                  className="shrink-0"
                  aria-label={t("workspaces.edit.open", { name: workspace.name })}
                  onClick={() => openModal({ kind: "editWorkspace", id: workspace.id })}
                >
                  <Pencil aria-hidden="true" size={14} />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Button disabled className="w-full">
        <Plus aria-hidden="true" size={16} />
        {t("shell.rail.newSession")}
      </Button>
    </Panel>
  );
}
