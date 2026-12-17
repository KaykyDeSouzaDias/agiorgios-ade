import { useEffect, useState } from "react";
import { writeLayout } from "@/features/terminals/dockLayout";
import { useTerminalsStore, type RestoredPane } from "@/features/terminals/terminals.store";
import { worktreePath, type Session } from "@/lib/store";
import { claudeCommand, startOrResume } from "./claudeCommand";
import "./autosave";
import "./recordConversations";
import { useSessionsStore } from "./sessions.store";

/** Where the session's worktree is (derived by the backend), or null until it answers. */
export function useWorktree(sessionId: string): string | null {
  const [found, setFound] = useState<{ id: string; path: string } | null>(null);

  useEffect(() => {
    let current = true;
    worktreePath(sessionId)
      .then((path) => current && setFound({ id: sessionId, path }))
      .catch(() => current && setFound(null));
    return () => {
      current = false;
    };
  }, [sessionId]);

  return found?.id === sessionId ? found.path : null;
}

/** The terminals a saved session had besides Claude, each with the conversation it held. */
async function restoredPanes(session: Session, worktree: string): Promise<RestoredPane[]> {
  const rest = session.panes.filter((pane) => pane.kind !== "claude");
  return Promise.all(
    rest.map(async (pane): Promise<RestoredPane> => {
      const conversation = session.conversations.find((c) => c.paneId === pane.id);
      return {
        id: pane.id,
        kind: pane.kind === "extra" ? "extra" : "shell",
        place: pane.place,
        cwd: pane.place === "repo" ? session.repo : worktree,
        startup: conversation ? await startOrResume(conversation.id) : undefined,
      };
    }),
  );
}

/** Starts the terminals of an active session, once per run of the app, in its worktree. */
export function useSessionTerminals(sessionId: string, active: boolean, worktree: string | null) {
  const start = useTerminalsStore((s) => s.start);
  // When the panes are closed under an active session (a failed save), they start again.
  const running = useTerminalsStore((s) => s.bySession[sessionId] !== undefined);
  const held = useTerminalsStore((s) => s.held[sessionId] === true);

  useEffect(() => {
    if (!active || !worktree || held) return;
    if (useTerminalsStore.getState().bySession[sessionId]) return;
    const session = useSessionsStore.getState().sessions.find((s) => s.id === sessionId);
    if (!session) return;
    let current = true;
    void Promise.all([claudeCommand(session), restoredPanes(session, worktree)]).then(
      ([command, restored]) => {
        if (!current) return;
        // The arrangement the user saved; the dock reads it when the panes appear.
        if (session.layout) writeLayout(sessionId, parseLayout(session.layout));
        start(sessionId, worktree, command, restored);
      },
    );
    return () => {
      current = false;
    };
  }, [sessionId, active, worktree, start, running, held]);
}

function parseLayout(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
