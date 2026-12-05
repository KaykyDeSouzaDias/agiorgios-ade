import { useEffect } from "react";
import { AppShell } from "@/features/shell/AppShell";
import { ModalHost } from "@/features/shell/ModalHost";
import { NoWorkspace } from "@/features/workspaces/NoWorkspace";
import { WorkspaceHome } from "@/features/workspaces/WorkspaceHome";
import { selectActiveWorkspace, useWorkspacesStore } from "@/features/workspaces/workspaces.store";

/** The shell around the open workspace; with none open it shows the empty state. */
export default function App() {
  const load = useWorkspacesStore((s) => s.load);
  const active = useWorkspacesStore(selectActiveWorkspace);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell>
      {active ? <WorkspaceHome workspace={active} /> : <NoWorkspace />}
      <ModalHost />
    </AppShell>
  );
}
