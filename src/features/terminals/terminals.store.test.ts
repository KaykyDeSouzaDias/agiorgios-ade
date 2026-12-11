import { beforeEach, describe, expect, it, vi } from "vitest";

const registry = vi.hoisted(() => ({ openPane: vi.fn(), closePane: vi.fn() }));
vi.mock("./registry", () => registry);

import { paneId, selectTerminalCount, useTerminalsStore } from "./terminals.store";

describe("terminals store", () => {
  beforeEach(() => {
    Object.values(registry).forEach((m) => m.mockReset());
    useTerminalsStore.setState({ bySession: {}, held: {} });
  });

  it("starts a Claude pane with its command and a git shell, once per session", () => {
    const { start } = useTerminalsStore.getState();
    start("s1", "C:/wt", "claude --resume x");
    start("s1", "C:/wt", "claude --resume y");

    expect(registry.openPane).toHaveBeenCalledTimes(2);
    expect(registry.openPane).toHaveBeenCalledWith({
      id: "s1:claude",
      cwd: "C:/wt",
      startup: "claude --resume x",
    });
    expect(registry.openPane).toHaveBeenCalledWith({ id: "s1:shell", cwd: "C:/wt" });
    expect(useTerminalsStore.getState().bySession.s1?.map((p) => p.kind)).toEqual([
      "claude",
      "shell",
    ]);
    expect(paneId("s1", "shell")).toBe("s1:shell");
  });

  it("does not start the panes of a held session until it is released", () => {
    const { hold, release, start } = useTerminalsStore.getState();
    hold("s1");
    start("s1", "C:/wt", "c");
    expect(registry.openPane).not.toHaveBeenCalled();
    expect(useTerminalsStore.getState().bySession.s1).toBeUndefined();
    release("s1");
    start("s1", "C:/wt", "c");
    expect(registry.openPane).toHaveBeenCalledTimes(2);
  });

  it("counts the panes of every session and closes a session's panes", async () => {
    const { start, close } = useTerminalsStore.getState();
    start("s1", "C:/a", "c");
    start("s2", "C:/b", "c");
    expect(selectTerminalCount(useTerminalsStore.getState())).toBe(4);

    await close("s1");
    expect(registry.closePane).toHaveBeenCalledWith("s1:claude");
    expect(registry.closePane).toHaveBeenCalledWith("s1:shell");
    expect(selectTerminalCount(useTerminalsStore.getState())).toBe(2);
    await close("never-opened");
    expect(registry.closePane).toHaveBeenCalledTimes(2);
  });
});
