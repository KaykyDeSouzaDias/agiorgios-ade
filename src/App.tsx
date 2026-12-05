import { useEffect } from "react";
import { AppShell } from "@/features/shell/AppShell";
import { TerminalPane } from "@/features/terminals/TerminalPane";
import { ModalHost } from "@/features/shell/ModalHost";
import { NoWorkspace } from "@/features/workspaces/NoWorkspace";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";

/** The shell around the open workspace; with none open it shows the empty state. */
export default function App() {
  const load = useWorkspacesStore((s) => s.load);
  const active = useWorkspacesStore((s) => s.workspaces.find((w) => w.id === s.activeId));

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell>
      {active ? (
        <div className="h-full p-1">
          <TerminalPane />
        </div>
      ) : (
        <NoWorkspace />
      )}
      <ModalHost />
    </AppShell>
  );
}
