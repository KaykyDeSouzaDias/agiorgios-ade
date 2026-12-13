import { create } from "zustand";
import { closePane, openPane } from "./registry";

export type PaneKind = "claude" | "shell" | "extra";

/** Where an extra terminal opens: the session's worktree or the repo folder itself. */
type ExtraPlace = "worktree" | "repo";

export interface Pane {
  id: string;
  kind: PaneKind;
  /** Only for extra terminals. */
  place?: ExtraPlace;
  /** The Claude Code conversation running in this pane, once known. */
  resume?: string;
}

/** A terminal of a saved session that comes back: where it opens and what it types first. */
export interface RestoredPane {
  id: string;
  kind: "shell" | "extra";
  place?: ExtraPlace;
  cwd: string;
  /** `claude --resume <id>` when the terminal held a conversation. */
  startup?: string;
}

interface TerminalsState {
  /** The panes of each session that has been opened in this run of the app. */
  bySession: Record<string, Pane[]>;
  /** Sessions whose terminals must NOT be (re)started now, e.g. while their folder is removed. */
  held: Record<string, true>;
  hold: (sessionId: string) => void;
  release: (sessionId: string) => void;
  /**
   * Starts the panes of a session once; later calls for the same session do nothing. `restored` are
   * the extra terminals a saved session had (and the startup of its shell), which come back with it.
   */
  start: (sessionId: string, cwd: string, claudeCommand: string, restored?: RestoredPane[]) => void;
  /** Adds a plain terminal to a started session, in `cwd` (its worktree or the repo folder). */
  addExtra: (sessionId: string, cwd: string, place: ExtraPlace) => void;
  /** Remembers the Claude Code conversation a pane is running (any terminal can start one). */
  setResume: (sessionId: string, id: string, resume: string) => void;
  /** Kills one pane and drops it from its session. */
  closeOne: (sessionId: string, id: string) => void;
  /** Kills every pane of the session; settles once their processes are gone. */
  close: (sessionId: string) => Promise<void>;
}

let extras = 0;

/** The counter in `<session>:extra:<n>`, so new extras never reuse the id of a restored one. */
const extraNumber = (id: string) => Number(id.split(":extra:")[1]) || 0;

export const paneId = (sessionId: string, kind: PaneKind) => `${sessionId}:${kind}`;

export const useTerminalsStore = create<TerminalsState>((set, get) => ({
  bySession: {},
  held: {},

  hold: (sessionId) => set((s) => ({ held: { ...s.held, [sessionId]: true } })),

  release: (sessionId) =>
    set((s) => ({
      held: Object.fromEntries(Object.entries(s.held).filter(([id]) => id !== sessionId)),
    })),

  start: (sessionId, cwd, claudeCommand, restored = []) => {
    if (get().bySession[sessionId] || get().held[sessionId]) return;
    const claude: Pane = { id: paneId(sessionId, "claude"), kind: "claude" };
    const shell: Pane = { id: paneId(sessionId, "shell"), kind: "shell" };
    const known = (id: string) => (resume: string) => get().setResume(sessionId, id, resume);
    openPane({
      id: claude.id,
      cwd,
      startup: claudeCommand,
      onConversation: known(claude.id),
    });
    const shellStartup = restored.find((r) => r.id === shell.id)?.startup;
    openPane({ id: shell.id, cwd, startup: shellStartup, onConversation: known(shell.id) });
    const more: Pane[] = restored
      .filter((r) => r.kind === "extra")
      .map((r) => {
        extras = Math.max(extras, extraNumber(r.id));
        openPane({ id: r.id, cwd: r.cwd, startup: r.startup, onConversation: known(r.id) });
        return { id: r.id, kind: "extra", place: r.place };
      });
    set((s) => ({ bySession: { ...s.bySession, [sessionId]: [claude, shell, ...more] } }));
  },

  addExtra: (sessionId, cwd, place) => {
    const current = get().bySession[sessionId];
    if (!current) return;
    extras += 1;
    const pane: Pane = { id: `${sessionId}:extra:${extras}`, kind: "extra", place };
    openPane({
      id: pane.id,
      cwd,
      onConversation: (resume) => get().setResume(sessionId, pane.id, resume),
    });
    set((s) => ({ bySession: { ...s.bySession, [sessionId]: [...current, pane] } }));
  },

  setResume: (sessionId, id, resume) =>
    set((s) => {
      const panes = s.bySession[sessionId];
      if (!panes?.some((pane) => pane.id === id && pane.resume !== resume)) return s;
      return {
        bySession: {
          ...s.bySession,
          [sessionId]: panes.map((pane) => (pane.id === id ? { ...pane, resume } : pane)),
        },
      };
    }),

  closeOne: (sessionId, id) => {
    const current = get().bySession[sessionId];
    if (!current?.some((pane) => pane.id === id)) return;
    void closePane(id);
    set((s) => ({
      bySession: { ...s.bySession, [sessionId]: current.filter((pane) => pane.id !== id) },
    }));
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
