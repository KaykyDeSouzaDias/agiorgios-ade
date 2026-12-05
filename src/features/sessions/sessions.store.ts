import { create } from "zustand";
import { loadStore, type Session } from "@/lib/store";

interface SessionsState {
  /** Every session of every workspace, as the backend stores them. */
  sessions: Session[];
  /** The session whose page is open, or null while a workspace page (or Início) is shown. */
  selectedId: string | null;
  load: () => Promise<void>;
  select: (id: string | null) => void;
  /** A session that was just created: it joins the list and opens. */
  add: (session: Session) => void;
  /** The backend returned a newer copy of a session. */
  replace: (session: Session) => void;
}

export const useSessionsStore = create<SessionsState>((set) => ({
  sessions: [],
  selectedId: null,

  load: async () => {
    try {
      const data = await loadStore();
      set((s) => ({
        sessions: data.sessions,
        selectedId: data.sessions.some((x) => x.id === s.selectedId) ? s.selectedId : null,
      }));
    } catch {
      // The workspaces store already reports a failed read; the rail just shows no sessions.
    }
  },

  select: (id) => set({ selectedId: id }),

  replace: (session) =>
    set((s) => ({ sessions: s.sessions.map((x) => (x.id === session.id ? session : x)) })),

  add: (session) => set((s) => ({ sessions: [...s.sessions, session], selectedId: session.id })),
}));

/** Sessions of one workspace, oldest first (the order of their tabs). */
export function sessionsOfWorkspace(sessions: Session[], workspaceId: string): Session[] {
  return sessions
    .filter((s) => s.workspaceId === workspaceId)
    .sort((a, b) => a.createdAt - b.createdAt);
}
