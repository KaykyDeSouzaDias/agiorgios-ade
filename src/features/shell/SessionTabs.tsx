import { sessionsOfWorkspace, useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { cn } from "@/lib/utils";

/** One tab per session of the open workspace; filled dot = active, hollow = saved. */
export function SessionTabs() {
  const workspaceId = useWorkspacesStore((s) => s.activeId);
  const all = useSessionsStore((s) => s.sessions);
  const selectedId = useSessionsStore((s) => s.selectedId);
  const select = useSessionsStore((s) => s.select);
  const own = workspaceId ? sessionsOfWorkspace(all, workspaceId) : [];

  return (
    <>
      {own.map((session) => {
        const selected = session.id === selectedId;
        return (
          <button
            key={session.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => select(session.id)}
            className={cn(
              "flex max-w-[200px] items-center gap-1 border-r border-edge px-1.5 text-nav hover:bg-canvas",
              selected ? "bg-void text-ink" : "text-fog",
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
        );
      })}
    </>
  );
}
