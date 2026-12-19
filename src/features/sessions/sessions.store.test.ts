import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";
import { conversation } from "@/features/conversations/fixtures";

const api = vi.hoisted(() => ({ loadStore: vi.fn() }));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  ...api,
}));

import { sessionsOfWorkspace, useSessionsStore } from "./sessions.store";

const session = (id: string, workspaceId: string, createdAt = 1): Session => ({
  id,
  workspaceId,
  name: id,
  repo: "C:\\repos\\api",
  branch: `feat/${id}`,
  baseBranch: "main",
  subdir: "",
  status: "active",
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt,
  updatedAt: createdAt,
});

describe("sessions store", () => {
  beforeEach(() => {
    api.loadStore.mockReset();
    useSessionsStore.setState({ sessions: [], selectedId: null, openTabs: [] });
  });

  it("loads the sessions from the backend store", async () => {
    api.loadStore.mockResolvedValue({
      schemaVersion: 2,
      workspaces: [],
      sessions: [session("a", "w1")],
      conversations: [],
    });
    await useSessionsStore.getState().load();
    expect(useSessionsStore.getState().sessions.map((s) => s.id)).toEqual(["a"]);
  });

  it("keeps the selection while it exists and drops it when the session is gone", async () => {
    api.loadStore.mockResolvedValue({
      schemaVersion: 2,
      workspaces: [],
      sessions: [session("a", "w1")],
      conversations: [],
    });
    useSessionsStore.getState().select("a");
    await useSessionsStore.getState().load();
    expect(useSessionsStore.getState().selectedId).toBe("a");

    api.loadStore.mockResolvedValue({
      schemaVersion: 2,
      workspaces: [],
      sessions: [],
      conversations: [],
    });
    await useSessionsStore.getState().load();
    expect(useSessionsStore.getState().selectedId).toBeNull();
  });

  it("keeps what it had when the read fails", async () => {
    useSessionsStore.setState({ sessions: [session("a", "w1")] });
    api.loadStore.mockRejectedValue({ kind: "io", message: "x" });
    await useSessionsStore.getState().load();
    expect(useSessionsStore.getState().sessions).toHaveLength(1);
  });

  it("adds a new session and opens it", () => {
    useSessionsStore.setState({ sessions: [session("a", "w1")] });
    useSessionsStore.getState().add(session("b", "w1"));
    expect(useSessionsStore.getState().sessions.map((s) => s.id)).toEqual(["a", "b"]);
    expect(useSessionsStore.getState().selectedId).toBe("b");
  });

  it("replaces a session with its newer copy", () => {
    useSessionsStore.setState({ sessions: [session("a", "w1"), session("b", "w1")] });
    useSessionsStore.getState().replace({ ...session("a", "w1"), notes: "new" });
    expect(useSessionsStore.getState().sessions.map((s) => s.notes)).toEqual(["new", ""]);
  });

  it("removes a session and closes its screen when it was the open one", () => {
    useSessionsStore.setState({
      sessions: [session("a", "w1"), session("b", "w1")],
      selectedId: "a",
    });
    useSessionsStore.getState().remove("b");
    expect(useSessionsStore.getState().selectedId).toBe("a");
    useSessionsStore.getState().remove("a");
    expect(useSessionsStore.getState().sessions).toEqual([]);
    expect(useSessionsStore.getState().selectedId).toBeNull();
  });

  it("opens a tab when a session is picked, keeps it after leaving, and never opens it twice", () => {
    const { select } = useSessionsStore.getState();
    select("a");
    select("b");
    select("a");
    select(null);
    expect(useSessionsStore.getState().selectedId).toBeNull();
    expect(useSessionsStore.getState().openTabs).toEqual(["a", "b"]);
  });

  it("closing the open tab closes the page, closing another leaves it", () => {
    useSessionsStore.setState({ openTabs: ["a", "b"], selectedId: "a" });
    useSessionsStore.getState().closeTab("b");
    expect(useSessionsStore.getState()).toMatchObject({ openTabs: ["a"], selectedId: "a" });
    useSessionsStore.getState().closeTab("a");
    expect(useSessionsStore.getState()).toMatchObject({ openTabs: [], selectedId: null });
  });

  it("closing the last session tab also closes the mosaic", () => {
    useSessionsStore.setState({ openTabs: ["a", "b"], selectedId: null, mosaic: true });
    useSessionsStore.getState().closeTab("a");
    expect(useSessionsStore.getState().mosaic).toBe(true);
    useSessionsStore.getState().closeTab("b");
    expect(useSessionsStore.getState()).toMatchObject({ openTabs: [], mosaic: false });
  });

  it("a created session opens a tab; a deleted or vanished one loses it", async () => {
    useSessionsStore.getState().add(session("a", "w1"));
    expect(useSessionsStore.getState().openTabs).toEqual(["a"]);
    useSessionsStore.getState().add(session("b", "w1"));
    useSessionsStore.getState().remove("a");
    expect(useSessionsStore.getState().openTabs).toEqual(["b"]);

    api.loadStore.mockResolvedValue({
      schemaVersion: 2,
      workspaces: [],
      sessions: [],
      conversations: [],
    });
    await useSessionsStore.getState().load();
    expect(useSessionsStore.getState().openTabs).toEqual([]);
  });

  it("the mosaic replaces the open session but keeps the tabs, and picking a session leaves it", () => {
    useSessionsStore.setState({ openTabs: ["a"], selectedId: "a" });
    useSessionsStore.getState().showMosaic();
    expect(useSessionsStore.getState()).toMatchObject({
      mosaic: true,
      selectedId: null,
      openTabs: ["a"],
    });
    useSessionsStore.getState().select("a");
    expect(useSessionsStore.getState().mosaic).toBe(false);
    useSessionsStore.getState().showMosaic();
    useSessionsStore.getState().select(null);
    expect(useSessionsStore.getState().mosaic).toBe(false);
    useSessionsStore.getState().showMosaic();
    useSessionsStore.getState().add(session("n", "w1"));
    expect(useSessionsStore.getState().mosaic).toBe(false);
  });

  it("lists one workspace's sessions oldest first", () => {
    const all = [session("late", "w1", 20), session("other", "w2", 5), session("early", "w1", 10)];
    expect(sessionsOfWorkspace(all, "w1").map((s) => s.id)).toEqual(["early", "late"]);
  });

  it("keeps the tab of a conversation on load, and drops it once the conversation is gone", async () => {
    useSessionsStore.setState({ selectedId: "c1", openTabs: ["c1"] });
    api.loadStore.mockResolvedValue({
      schemaVersion: 2,
      workspaces: [],
      sessions: [],
      conversations: [conversation("c1")],
    });
    await useSessionsStore.getState().load();
    expect(useSessionsStore.getState()).toMatchObject({ selectedId: "c1", openTabs: ["c1"] });

    api.loadStore.mockResolvedValue({
      schemaVersion: 2,
      workspaces: [],
      sessions: [],
      conversations: [],
    });
    await useSessionsStore.getState().load();
    expect(useSessionsStore.getState()).toMatchObject({ selectedId: null, openTabs: [] });
  });
});
