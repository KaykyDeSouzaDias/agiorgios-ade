import { useEffect, useState } from "react";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { worktreePath } from "@/lib/store";
import { claudeCommand } from "./claudeCommand";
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
    void claudeCommand(session).then((command) => {
      if (current) start(sessionId, worktree, command);
    });
    return () => {
      current = false;
    };
  }, [sessionId, active, worktree, start, running, held]);
}
