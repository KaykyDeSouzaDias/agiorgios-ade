import { create } from "zustand";
import { closePane, openPane } from "./registry";

export type PaneKind = "claude" | "shell";

export interface Pane {
  id: string;
  kind: PaneKind;
}

interface TerminalsState {
  /** The panes of each session that has been opened in this run of the app. */
  bySession: Record<string, Pane[]>;
  /** Sessions whose terminals must NOT be (re)started now, e.g. while their folder is removed. */
  held: Record<string, true>;
  hold: (sessionId: string) => void;
  release: (sessionId: string) => void;
  /** Starts the panes of a session once; later calls for the same session do nothing. */
  start: (sessionId: string, cwd: string, claudeCommand: string) => void;
  /** Kills every pane of the session; settles once their processes are gone. */
  close: (sessionId: string) => Promise<void>;
}

export const paneId = (sessionId: string, kind: PaneKind) => `${sessionId}:${kind}`;

export const useTerminalsStore = create<TerminalsState>((set, get) => ({
  bySession: {},
  held: {},

  hold: (sessionId) => set((s) => ({ held: { ...s.held, [sessionId]: true } })),

  release: (sessionId) =>
    set((s) => ({
      held: Object.fromEntries(Object.entries(s.held).filter(([id]) => id !== sessionId)),
    })),

  start: (sessionId, cwd, claudeCommand) => {
    if (get().bySession[sessionId] || get().held[sessionId]) return;
    const claude: Pane = { id: paneId(sessionId, "claude"), kind: "claude" };
    const shell: Pane = { id: paneId(sessionId, "shell"), kind: "shell" };
    openPane({ id: claude.id, cwd, startup: claudeCommand });
    openPane({ id: shell.id, cwd });
    set((s) => ({ bySession: { ...s.bySession, [sessionId]: [claude, shell] } }));
  },

  close: async (sessionId) => {
    const panes = get().bySession[sessionId] ?? [];
    set((s) => {
      const rest = Object.entries(s.bySession).filter(([id]) => id !== sessionId);
      return { bySession: Object.fromEntries(rest) };
    });
    await Promise.all(panes.map((pane) => closePane(pane.id)));
  },
}));

export const selectTerminalCount = (s: TerminalsState) =>
  Object.values(s.bySession).reduce((sum, panes) => sum + panes.length, 0);
