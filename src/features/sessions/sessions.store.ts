import { create } from "zustand";

/**
 * A session persists; its worktree does not (see docs/contexts/sessions).
 * "active" = has a folder and terminals; "saved" = branch and context only.
 */
type SessionStatus = "active" | "saved";

export interface Session {
  id: string;
  name: string;
  repo: string;
  branch: string;
  status: SessionStatus;
}

interface SessionsState {
  sessions: Session[];
  addSession: (input: Omit<Session, "id" | "status">) => Session;
  saveSession: (id: string) => void;
  resumeSession: (id: string) => void;
  deleteSession: (id: string) => void;
}

function setStatus(sessions: Session[], id: string, status: SessionStatus): Session[] {
  return sessions.map((s) => (s.id === id ? { ...s, status } : s));
}

export const useSessionsStore = create<SessionsState>((set, get) => ({
  sessions: [],

  addSession: (input) => {
    const duplicate = get().sessions.find(
      (s) => s.repo === input.repo && s.branch === input.branch,
    );
    if (duplicate) return duplicate;
    const session: Session = { ...input, id: crypto.randomUUID(), status: "active" };
    set((state) => ({ sessions: [...state.sessions, session] }));
    return session;
  },

  saveSession: (id) => set((state) => ({ sessions: setStatus(state.sessions, id, "saved") })),
  resumeSession: (id) => set((state) => ({ sessions: setStatus(state.sessions, id, "active") })),
  deleteSession: (id) => set((state) => ({ sessions: state.sessions.filter((s) => s.id !== id) })),
}));
