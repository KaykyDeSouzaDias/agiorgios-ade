import { useEffect } from "react";
import { AppShell } from "@/features/shell/AppShell";
import { ModalHost } from "@/features/shell/ModalHost";
import { MosaicPage } from "@/features/mosaic/MosaicPage";
import { SessionPage } from "@/features/sessions/SessionPage";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { NoWorkspace } from "@/features/workspaces/NoWorkspace";
import { WorkspaceHome } from "@/features/workspaces/WorkspaceHome";
import { selectActiveWorkspace, useWorkspacesStore } from "@/features/workspaces/workspaces.store";

/** The shell around the open workspace; with none open it shows the empty state. */
export default function App() {
  const load = useWorkspacesStore((s) => s.load);
  const loadSessions = useSessionsStore((s) => s.load);
  const active = useWorkspacesStore(selectActiveWorkspace);
  const mosaic = useSessionsStore((s) => s.mosaic);
  const session = useSessionsStore((s) => s.sessions.find((x) => x.id === s.selectedId));

  useEffect(() => {
    void load();
    void loadSessions();
  }, [load, loadSessions]);

  return (
    <AppShell>
      {active ? (
        mosaic ? (
          <MosaicPage />
        ) : session ? (
          <SessionPage key={session.id} session={session} />
        ) : (
          <WorkspaceHome workspace={active} />
        )
      ) : (
        <NoWorkspace />
      )}
      <ModalHost />
    </AppShell>
  );
}
