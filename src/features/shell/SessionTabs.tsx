import { X } from "lucide-react";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * One tab per session the user opened, from any workspace: they stay while the user visits Início or
 * a workspace page. Filled dot = active, hollow = saved.
 */
export function SessionTabs() {
  const sessions = useSessionsStore((s) => s.sessions);
  const openTabs = useSessionsStore((s) => s.openTabs);
  const selectedId = useSessionsStore((s) => s.selectedId);
  const select = useSessionsStore((s) => s.select);
  const closeTab = useSessionsStore((s) => s.closeTab);
  const setActive = useWorkspacesStore((s) => s.setActive);
  const tabs = openTabs.flatMap((id) => sessions.find((s) => s.id === id) ?? []);

  return (
    <>
      {tabs.map((session) => {
        const selected = session.id === selectedId;
        return (
          <div
            key={session.id}
            className={cn(
              "flex max-w-[220px] items-stretch border-r border-edge",
              selected ? "bg-void text-ink" : "text-fog hover:bg-canvas",
            )}
          >
            <button
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setActive(session.workspaceId);
                select(session.id);
              }}
              className="flex min-w-0 items-center gap-1 pl-1.5 pr-1 text-nav"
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
            <button
              type="button"
              aria-label={t("shell.sessions.closeTab", { name: session.name })}
              onClick={() => closeTab(session.id)}
              className="flex w-3 shrink-0 items-center justify-center hover:text-ink"
            >
              <X aria-hidden="true" size={14} />
            </button>
          </div>
        );
      })}
    </>
  );
}
