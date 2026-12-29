import { create } from "zustand";
import { loadStore, type Session } from "@/lib/store";
import { readTabs, writeTabs } from "./tabsStorage";

interface SessionsState {
  /** Every session of every workspace, as the backend stores them. */
  sessions: Session[];
  /** The session whose page is open, or null while a workspace page (or Início) is shown. */
  selectedId: string | null;
  /**
   * Sessions with a tab in the strip, in the order they were opened. A tab opens when the user picks
   * the session and stays when they go to Início or a workspace page; it does not follow the open workspace.
   */
  openTabs: string[];
  /** The "Todas" mosaic is the open page (no session is selected while it is). */
  mosaic: boolean;
  load: () => Promise<void>;
  /** Opens the session's page (and its tab); `null` leaves the page but keeps every tab. */
  select: (id: string | null) => void;
  /** Opens the mosaic of every running terminal; tabs stay. */
  showMosaic: () => void;
  /** Removes a tab; if it was the open page, the page closes too. */
  closeTab: (id: string) => void;
  /** A session that was just created: it joins the list and opens. */
  add: (session: Session) => void;
  /** A session created in the background: it joins the list without opening. */
  insert: (session: Session) => void;
  /** The backend returned a newer copy of a session. */
  replace: (session: Session) => void;
  /** The session was deleted: it leaves the list and, if open, the screen. */
  remove: (id: string) => void;
}

/** The saved tabs are applied once; until then the store must not overwrite them with its empty state. */
let restored = false;

export const useSessionsStore = create<SessionsState>((set) => ({
  sessions: [],
  selectedId: null,
  openTabs: [],
  mosaic: false,

  load: async () => {
    try {
      const data = await loadStore();
      // Tabs hold sessions and conversations alike: both are opened from the same strip.
      const exists = (id: string | null) =>
        data.sessions.some((x) => x.id === id) || data.conversations.some((x) => x.id === id);
      // The first read brings back the tabs of the last run; later reads only drop what is gone.
      const saved = restored ? { openTabs: [], selectedId: null } : readTabs();
      restored = true;
      set((s) => {
        const openTabs = [...new Set([...saved.openTabs, ...s.openTabs])].filter(exists);
        const selectedId = s.selectedId ?? saved.selectedId;
        return {
          sessions: data.sessions,
          selectedId: exists(selectedId) ? selectedId : null,
          openTabs:
            selectedId && exists(selectedId) && !openTabs.includes(selectedId)
              ? [...openTabs, selectedId]
              : openTabs,
        };
      });
    } catch {
      // The workspaces store already reports a failed read; the rail just shows no sessions.
    }
  },

  select: (id) =>
    set((s) => ({
      selectedId: id,
      mosaic: false,
      openTabs: id && !s.openTabs.includes(id) ? [...s.openTabs, id] : s.openTabs,
    })),

  showMosaic: () => set({ mosaic: true, selectedId: null }),

  closeTab: (id) =>
    set((s) => ({
      openTabs: s.openTabs.filter((x) => x !== id),
      selectedId: s.selectedId === id ? null : s.selectedId,
      // The mosaic only exists while some session tab is open.
      mosaic: s.mosaic && s.openTabs.some((x) => x !== id),
    })),

  insert: (session) => set((s) => ({ sessions: [...s.sessions, session] })),

  replace: (session) =>
    set((s) => ({ sessions: s.sessions.map((x) => (x.id === session.id ? session : x)) })),

  remove: (id) =>
    set((s) => ({
      sessions: s.sessions.filter((x) => x.id !== id),
      selectedId: s.selectedId === id ? null : s.selectedId,
      openTabs: s.openTabs.filter((x) => x !== id),
      mosaic: s.mosaic && s.openTabs.some((x) => x !== id),
    })),

  add: (session) =>
    set((s) => ({
      sessions: [...s.sessions, session],
      selectedId: session.id,
      mosaic: false,
      openTabs: [...s.openTabs, session.id],
    })),
}));

/** Sessions of one workspace, oldest first (the order of their tabs). */
export function sessionsOfWorkspace(sessions: Session[], workspaceId: string): Session[] {
  return sessions
    .filter((s) => s.workspaceId === workspaceId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

useSessionsStore.subscribe(({ openTabs, selectedId }) => {
  if (restored) writeTabs({ openTabs, selectedId });
});
