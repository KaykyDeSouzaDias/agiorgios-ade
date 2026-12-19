import { useEffect, useRef, useState } from "react";
import { writeLayout } from "@/features/terminals/dockLayout";
import { useTerminalsStore, type RestoredPane } from "@/features/terminals/terminals.store";
import { joinSubdir } from "@/lib/joinSubdir";
import { worktreePath, type PaneRef } from "@/lib/store";
import { claudeCommand, startOrResume } from "./claudeCommand";
import "./autosave";
import "./recordConversations";
import { findOwner, type TerminalOwner } from "./owners";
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

/** The terminals an owner had besides Claude, each with the conversation it held. */
async function restoredPanes(
  owner: TerminalOwner,
  cwdFor: (place?: PaneRef["place"]) => string,
): Promise<RestoredPane[]> {
  const rest = owner.panes.filter((pane) => pane.kind !== "claude");
  return Promise.all(
    rest.map(async (pane): Promise<RestoredPane> => {
      const conversation = owner.conversations.find((c) => c.paneId === pane.id);
      return {
        id: pane.id,
        kind: pane.kind === "extra" ? "extra" : "shell",
        place: pane.place,
        cwd: cwdFor(pane.place),
        startup: conversation ? await startOrResume(conversation.id) : undefined,
      };
    }),
  );
}

/**
 * Starts the terminals of a session or a conversation, once per run of the app, in `cwd`. `cwdFor`
 * says where an extra terminal that was saved with a `place` opens.
 */
export function useOwnerTerminals(
  ownerId: string,
  enabled: boolean,
  cwd: string | null,
  cwdFor: (place?: PaneRef["place"]) => string,
) {
  const start = useTerminalsStore((s) => s.start);
  // When the panes are closed under an active owner (a failed save), they start again.
  const running = useTerminalsStore((s) => s.bySession[ownerId] !== undefined);
  const held = useTerminalsStore((s) => s.held[ownerId] === true);
  // A closure of the caller, read when the terminals start; a new one must not restart them.
  const place = useRef(cwdFor);
  useEffect(() => {
    place.current = cwdFor;
  });

  useEffect(() => {
    if (!enabled || !cwd || held) return;
    if (useTerminalsStore.getState().bySession[ownerId]) return;
    const owner = findOwner(ownerId);
    if (!owner) return;
    let current = true;
    void Promise.all([
      claudeCommand({ id: ownerId, conversations: owner.conversations }),
      restoredPanes(owner, place.current),
    ]).then(([command, restored]) => {
      if (!current) return;
      // The arrangement the user saved; the dock reads it when the panes appear.
      if (owner.layout) writeLayout(ownerId, parseLayout(owner.layout));
      start(ownerId, cwd, command, restored);
    });
    return () => {
      current = false;
    };
  }, [ownerId, enabled, cwd, start, running, held]);
}

/** Starts the terminals of an active session, once per run of the app, in its worktree. */
export function useSessionTerminals(sessionId: string, active: boolean, worktree: string | null) {
  // A session moved from a conversation in a repository's subfolder opens its terminals there again.
  const subdir = useSessionsStore((s) => s.sessions.find((x) => x.id === sessionId)?.subdir) ?? "";
  const cwd = worktree ? joinSubdir(worktree, subdir) : null;
  useOwnerTerminals(sessionId, active, cwd, (place) => {
    const repo = useSessionsStore.getState().sessions.find((s) => s.id === sessionId)?.repo;
    return place === "repo" && repo ? repo : (cwd ?? "");
  });
}

function parseLayout(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
