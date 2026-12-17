import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyLayout,
  onLayoutWritten,
  readLayout,
  syncPanes,
  writeLayout,
  type DockApi,
} from "./dockLayout";

const pane = (id: string) => ({ id, title: id });
const two = [pane("s1:claude"), pane("s1:shell")];

function fakeApi(restored: string[] = [], throws = false, stacked = false) {
  const api = {
    panels: restored.map((id) => ({ id, api: { updateParameters: vi.fn() } })),
    get groups() {
      return [{ panels: stacked ? restored : restored.slice(0, 1) }];
    },
    addPanel: vi.fn((options: { id: string; position?: unknown }) =>
      api.panels.push({ id: options.id, api: { updateParameters: vi.fn() } }),
    ),
    removePanel: vi.fn((panel: { id: string }) => {
      api.panels = api.panels.filter((p) => p.id !== panel.id);
    }),
    fromJSON: vi.fn(() => {
      if (throws) throw new Error("old layout");
    }),
    clear: vi.fn(() => {
      api.panels = [];
    }),
  };
  return api;
}
const asApi = (api: ReturnType<typeof fakeApi>) => api as unknown as DockApi;

describe("syncPanes", () => {
  it("stacks the panes in one column, first on top", () => {
    const api = fakeApi();
    syncPanes(asApi(api), two, 1);
    expect(api.addPanel.mock.calls[0]?.[0]).not.toHaveProperty("position.referencePanel");
    expect(api.addPanel.mock.calls[1]?.[0]).toMatchObject({
      id: "s1:shell",
      position: { referencePanel: "s1:claude", direction: "below" },
    });
  });

  it("lays a grid of two columns: the first row to the right, the next rows below", () => {
    const api = fakeApi();
    syncPanes(asApi(api), ["a", "b", "c", "d"].map(pane), 2);
    const positions = api.addPanel.mock.calls.map((c) => c[0].position);
    expect(positions).toEqual([
      undefined,
      { referencePanel: "a", direction: "right" },
      { referencePanel: "a", direction: "below" },
      { referencePanel: "b", direction: "below" },
    ]);
  });

  it("closes panels of panes that are gone and adds the new ones, keeping the rest", () => {
    const api = fakeApi(["a", "b"]);
    syncPanes(asApi(api), [pane("b"), pane("c")], 2);
    expect(api.removePanel).toHaveBeenCalledTimes(1);
    expect(api.panels.map((p) => p.id)).toEqual(["b", "c"]);
    expect(api.addPanel).toHaveBeenCalledTimes(1);
  });
});

describe("applyLayout", () => {
  it("uses the default grid when nothing was saved", () => {
    const api = fakeApi();
    applyLayout(asApi(api), two, null, 1);
    expect(api.fromJSON).not.toHaveBeenCalled();
    expect(api.addPanel).toHaveBeenCalledTimes(2);
  });

  it("restores a saved layout and only syncs what differs", () => {
    const api = fakeApi(["s1:shell", "s1:claude"]);
    applyLayout(asApi(api), two, { grid: {} }, 1);
    expect(api.fromJSON).toHaveBeenCalled();
    expect(api.addPanel).not.toHaveBeenCalled();
  });

  it("starts over when the saved layout stacked terminals as tabs", () => {
    const api = fakeApi(["s1:claude", "s1:shell"], false, true);
    applyLayout(asApi(api), two, { grid: {} }, 1);
    expect(api.clear).toHaveBeenCalled();
  });

  it("starts over when the saved layout cannot be read", () => {
    const api = fakeApi([], true);
    applyLayout(asApi(api), two, { grid: {} }, 1);
    expect(api.clear).toHaveBeenCalled();
    expect(api.addPanel).toHaveBeenCalledTimes(2);
  });
});

describe("saved layouts", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips by name and ignores corrupt data", () => {
    writeLayout("s1", { grid: 1 });
    expect(readLayout("s1")).toEqual({ grid: 1 });
    expect(readLayout("s2")).toBeNull();
    localStorage.setItem("agiorgios.layout.s3", "{nope");
    expect(readLayout("s3")).toBeNull();
  });
});

describe("onLayoutWritten", () => {
  it("tells the listener which dock was written, until it unsubscribes", () => {
    const listener = vi.fn();
    const stop = onLayoutWritten(listener);
    writeLayout("s1", { a: 1 });
    expect(listener).toHaveBeenCalledWith("s1");
    stop();
    writeLayout("s1", { a: 2 });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
