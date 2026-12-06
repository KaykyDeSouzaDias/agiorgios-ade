import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyLayout, readLayout, writeLayout, type DockApi } from "./dockLayout";

const panes = [
  { id: "s1:claude", title: "Claude Code" },
  { id: "s1:shell", title: "Terminal de git" },
];

function fakeApi(restored: string[] = [], throws = false) {
  const api = {
    panels: [] as { id: string }[],
    addPanel: vi.fn((options: { id: string }) => api.panels.push({ id: options.id })),
    fromJSON: vi.fn(() => {
      if (throws) throw new Error("old layout");
      api.panels = restored.map((id) => ({ id }));
    }),
    clear: vi.fn(() => {
      api.panels = [];
    }),
  };
  return api satisfies DockApi;
}

describe("applyLayout", () => {
  it("stacks the panes, first on top, when nothing was saved", () => {
    const api = fakeApi();
    applyLayout(api, panes, null);
    expect(api.fromJSON).not.toHaveBeenCalled();
    expect(api.addPanel).toHaveBeenCalledTimes(2);
    expect(api.addPanel.mock.calls[1]?.[0]).toMatchObject({
      id: "s1:shell",
      position: { referencePanel: "s1:claude", direction: "below" },
    });
  });

  it("keeps a saved layout that holds exactly these panes", () => {
    const api = fakeApi(["s1:shell", "s1:claude"]);
    applyLayout(api, panes, { grid: {} });
    expect(api.addPanel).not.toHaveBeenCalled();
    expect(api.clear).not.toHaveBeenCalled();
  });

  it("drops a saved layout of other panes, or one that cannot be read", () => {
    const other = fakeApi(["s1:claude"]);
    applyLayout(other, panes, { grid: {} });
    expect(other.clear).toHaveBeenCalled();
    expect(other.addPanel).toHaveBeenCalledTimes(2);

    const broken = fakeApi([], true);
    applyLayout(broken, panes, { grid: {} });
    expect(broken.addPanel).toHaveBeenCalledTimes(2);
  });
});

describe("saved layouts", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips per session and ignores corrupt data", () => {
    writeLayout("s1", { grid: 1 });
    expect(readLayout("s1")).toEqual({ grid: 1 });
    expect(readLayout("s2")).toBeNull();
    localStorage.setItem("agiorgios.layout.s3", "{nope");
    expect(readLayout("s3")).toBeNull();
  });
});
