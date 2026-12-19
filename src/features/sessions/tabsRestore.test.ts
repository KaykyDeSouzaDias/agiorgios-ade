import { describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const api = vi.hoisted(() => ({ loadStore: vi.fn() }));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  ...api,
}));

import { useSessionsStore } from "./sessions.store";
import { readTabs, writeTabs } from "./tabsStorage";

const session = (id: string): Session => ({
  id,
  workspaceId: "w1",
  name: id,
  repo: "C:/api",
  branch: `feat/${id}`,
  baseBranch: "main",
  subdir: "",
  status: "active",
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
});

describe("tabs across restarts", () => {
  it("does not overwrite the saved tabs before they are restored", () => {
    writeTabs({ openTabs: ["a", "b"], selectedId: "b" });
    useSessionsStore.setState({ openTabs: [], selectedId: null });
    expect(readTabs()).toEqual({ openTabs: ["a", "b"], selectedId: "b" });
  });

  it("brings the tabs back on the first load, skipping sessions that no longer exist", async () => {
    api.loadStore.mockResolvedValue({
      schemaVersion: 2,
      workspaces: [],
      sessions: [session("a"), session("b")],
      conversations: [],
    });
    writeTabs({ openTabs: ["a", "gone", "b"], selectedId: "b" });
    await useSessionsStore.getState().load();
    expect(useSessionsStore.getState().openTabs).toEqual(["a", "b"]);
    expect(useSessionsStore.getState().selectedId).toBe("b");
  });

  it("saves every change of the tabs for the next run", () => {
    useSessionsStore.getState().select("a");
    useSessionsStore.getState().closeTab("b");
    expect(readTabs()).toEqual({ openTabs: ["a"], selectedId: "a" });
  });

  it("reads nothing from corrupt storage", () => {
    localStorage.setItem("agiorgios.tabs", "{not json");
    expect(readTabs()).toEqual({ openTabs: [], selectedId: null });
    localStorage.setItem("agiorgios.tabs", JSON.stringify({ openTabs: [1, "a"], selectedId: 3 }));
    expect(readTabs()).toEqual({ openTabs: ["a"], selectedId: null });
  });
});
