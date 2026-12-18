import { useEffect } from "react";
import { AppShell } from "@/features/shell/AppShell";
import { CloseGuard } from "@/features/shell/CloseGuard";
import { ModalHost } from "@/features/shell/ModalHost";
import { ConversationPage } from "@/features/conversations/ConversationPage";
import { useConversationsStore } from "@/features/conversations/conversations.store";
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
  const loadConversations = useConversationsStore((s) => s.load);
  const active = useWorkspacesStore(selectActiveWorkspace);
  const mosaic = useSessionsStore((s) => s.mosaic);
  const session = useSessionsStore((s) => s.sessions.find((x) => x.id === s.selectedId));

  const selectedId = useSessionsStore((s) => s.selectedId);
  const conversation = useConversationsStore((s) =>
    s.conversations.find((x) => x.id === selectedId),
  );

  const loaded = useWorkspacesStore((s) => s.loaded);
  const setActive = useWorkspacesStore((s) => s.setActive);
  const sessionWorkspace = session?.workspaceId;

  // A session brought back from the last run opens in its own workspace.
  useEffect(() => {
    if (loaded && sessionWorkspace) setActive(sessionWorkspace);
  }, [loaded, sessionWorkspace, setActive]);

  useEffect(() => {
    void load();
    void loadSessions();
    void loadConversations();
  }, [load, loadSessions, loadConversations]);

  return (
    <AppShell>
      {conversation ? (
        <ConversationPage key={conversation.id} conversation={conversation} />
      ) : active ? (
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
      <CloseGuard />
    </AppShell>
  );
}
