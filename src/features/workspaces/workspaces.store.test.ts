import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({
  loadStore: vi.fn(),
  createWorkspace: vi.fn(),
  updateWorkspace: vi.fn(),
  deleteWorkspace: vi.fn(),
}));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  ...api,
}));

import {
  selectActiveWorkspace,
  selectWorkspaces,
  selectWorkspacesError,
  useWorkspacesStore,
} from "./workspaces.store";

const ws = (id: string, name = id): Workspace => ({
  id,
  name,
  slug: name,
  rule: "careful",
  presets: [],
});

const state = () => useWorkspacesStore.getState();

describe("workspaces store", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    useWorkspacesStore.setState({ workspaces: [], activeId: null, loaded: false, error: null });
  });

  it("loads workspaces and activates the first one", async () => {
    api.loadStore.mockResolvedValue({
      schemaVersion: 2,
      workspaces: [ws("a"), ws("b")],
      sessions: [],
      conversations: [],
    });
    await state().load();
    expect(selectWorkspaces(state())).toHaveLength(2);
    expect(selectActiveWorkspace(state())?.id).toBe("a");
    expect(state().loaded).toBe(true);
  });

  it("keeps the active workspace across reloads when it still exists", async () => {
    api.loadStore.mockResolvedValue({
      schemaVersion: 2,
      workspaces: [ws("a"), ws("b")],
      sessions: [],
      conversations: [],
    });
    await state().load();
    state().setActive("b");
    await state().load();
    expect(state().activeId).toBe("b");
  });

  it("records a typed error and stays unloaded when loading fails", async () => {
    api.loadStore.mockRejectedValue({ kind: "corrupt", message: "bad", backupPath: "x.bak" });
    await state().load();
    expect(selectWorkspacesError(state())).toMatchObject({ kind: "corrupt" });
    expect(state().loaded).toBe(false);
  });

  it("wraps unknown failures as io errors", async () => {
    api.createWorkspace.mockRejectedValue("boom");
    expect(await state().add({ name: "x", rule: "free" })).toBeNull();
    expect(state().error).toEqual({ kind: "io", message: "boom" });
  });

  it("adds, updates and removes, falling back to another active workspace", async () => {
    api.createWorkspace.mockResolvedValueOnce(ws("a")).mockResolvedValueOnce(ws("b"));
    await state().add({ name: "a", rule: "careful" });
    await state().add({ name: "b", rule: "careful" });
    expect(state().activeId).toBe("b");
    state().setActive("a");

    api.updateWorkspace.mockResolvedValue({ ...ws("a"), rule: "free" });
    await state().update("a", { rule: "free" });
    expect(state().workspaces[0]?.rule).toBe("free");

    api.deleteWorkspace.mockResolvedValue(undefined);
    await state().remove("a");
    expect(state().workspaces.map((w) => w.id)).toEqual(["b"]);
    expect(state().activeId).toBe("b");
  });

  it("goes home with a null active workspace and clears errors on demand", () => {
    useWorkspacesStore.setState({
      workspaces: [ws("a")],
      activeId: "a",
      error: { kind: "io", message: "x" },
    });
    state().setActive(null);
    expect(selectActiveWorkspace(state())).toBeNull();
    state().clearError();
    expect(state().error).toBeNull();
  });

  it("keeps the workspace when the backend refuses to delete it", async () => {
    useWorkspacesStore.setState({ workspaces: [ws("a")], activeId: "a" });
    api.deleteWorkspace.mockRejectedValue({ kind: "workspaceNotEmpty", sessionCount: 2 });
    await state().remove("a");
    expect(state().workspaces).toHaveLength(1);
    expect(state().error).toEqual({ kind: "workspaceNotEmpty", sessionCount: 2 });
  });

  it("clears the error after a successful action", async () => {
    useWorkspacesStore.setState({ error: { kind: "io", message: "old" } });
    api.createWorkspace.mockResolvedValue(ws("a"));
    await state().add({ name: "a", rule: "free" });
    expect(state().error).toBeNull();
  });
});
