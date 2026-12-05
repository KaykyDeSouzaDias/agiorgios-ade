import { create } from "zustand";
import {
  createWorkspace,
  deleteWorkspace,
  isStoreError,
  loadStore,
  updateWorkspace,
  type NewWorkspace,
  type StoreError,
  type Workspace,
  type WorkspacePatch,
} from "@/lib/store";

interface WorkspacesState {
  workspaces: Workspace[];
  activeId: string | null;
  loaded: boolean;
  /** Last failed action, for the UI to show; null when the last action worked. */
  error: StoreError | null;
  load: () => Promise<void>;
  add: (input: NewWorkspace) => Promise<Workspace | null>;
  update: (id: string, patch: WorkspacePatch) => Promise<Workspace | null>;
  remove: (id: string) => Promise<void>;
  /** Switching never touches terminals of other workspaces. `null` goes to the home screen. */
  setActive: (id: string | null) => void;
  clearError: () => void;
}

function toStoreError(err: unknown): StoreError {
  return isStoreError(err) ? err : { kind: "io", message: String(err) };
}

export const useWorkspacesStore = create<WorkspacesState>((set, get) => {
  /** Runs an action, recording a typed error instead of throwing. */
  async function attempt<T>(action: () => Promise<T>): Promise<T | null> {
    try {
      const result = await action();
      set({ error: null });
      return result;
    } catch (err) {
      set({ error: toStoreError(err) });
      return null;
    }
  }

  return {
    workspaces: [],
    activeId: null,
    loaded: false,
    error: null,

    load: async () => {
      const data = await attempt(loadStore);
      if (!data) return;
      const { activeId } = get();
      const keep = data.workspaces.some((w) => w.id === activeId);
      set({
        workspaces: data.workspaces,
        loaded: true,
        activeId: keep ? activeId : (data.workspaces[0]?.id ?? null),
      });
    },

    add: async (input) => {
      const workspace = await attempt(() => createWorkspace(input));
      if (workspace) {
        set((s) => ({
          workspaces: [...s.workspaces, workspace],
          activeId: workspace.id,
        }));
      }
      return workspace;
    },

    update: async (id, patch) => {
      const updated = await attempt(() => updateWorkspace(id, patch));
      if (updated) {
        set((s) => ({ workspaces: s.workspaces.map((w) => (w.id === id ? updated : w)) }));
      }
      return updated;
    },

    remove: async (id) => {
      const done = await attempt(async () => {
        await deleteWorkspace(id);
        return true;
      });
      if (!done) return;
      set((s) => {
        const workspaces = s.workspaces.filter((w) => w.id !== id);
        const activeId = s.activeId === id ? (workspaces[0]?.id ?? null) : s.activeId;
        return { workspaces, activeId };
      });
    },

    setActive: (id) => set({ activeId: id }),
    clearError: () => set({ error: null }),
  };
});

export const selectWorkspaces = (s: WorkspacesState) => s.workspaces;
export const selectActiveWorkspace = (s: WorkspacesState) =>
  s.workspaces.find((w) => w.id === s.activeId) ?? null;
export const selectWorkspacesError = (s: WorkspacesState) => s.error;
