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
      onConversation: expect.any(Function) as unknown,
    });
    expect(registry.openPane).toHaveBeenCalledWith({
      id: "s1:shell",
      cwd: "C:/wt",
      onConversation: expect.any(Function) as unknown,
    });
    expect(useTerminalsStore.getState().bySession.s1?.map((p) => p.kind)).toEqual([
      "claude",
      "shell",
    ]);
    expect(paneId("s1", "shell")).toBe("s1:shell");
  });

  it("brings back the extra terminals of a saved session, with their conversation", () => {
    const { start, addExtra } = useTerminalsStore.getState();
    start("s1", "C:/wt", "c", [
      { id: "s1:shell", kind: "shell", cwd: "C:/wt", startup: "claude --resume sh" },
      {
        id: "s1:extra:7",
        kind: "extra",
        place: "repo",
        cwd: "C:/repo",
        startup: "claude --resume ex",
      },
      { id: "s1:extra:9", kind: "extra", place: "worktree", cwd: "C:/wt" },
    ]);

    expect(useTerminalsStore.getState().bySession.s1?.map((p) => p.id)).toEqual([
      "s1:claude",
      "s1:shell",
      "s1:extra:7",
      "s1:extra:9",
    ]);
    expect(registry.openPane).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s1:shell", startup: "claude --resume sh" }),
    );
    expect(registry.openPane).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s1:extra:7", cwd: "C:/repo", startup: "claude --resume ex" }),
    );
    expect(useTerminalsStore.getState().bySession.s1?.[2]?.place).toBe("repo");

    // A terminal opened later must not reuse the id of a restored one.
    addExtra("s1", "C:/wt", "worktree");
    const ids = useTerminalsStore.getState().bySession.s1?.map((p) => p.id) ?? [];
    expect(new Set(ids).size).toBe(ids.length);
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

  it("adds extra terminals to a started session and closes one without touching the rest", () => {
    const { start, addExtra, closeOne } = useTerminalsStore.getState();
    addExtra("s1", "C:/wt", "worktree");
    expect(registry.openPane).not.toHaveBeenCalled();

    start("s1", "C:/wt", "c");
    registry.openPane.mockClear();
    addExtra("s1", "C:/repo", "repo");
    addExtra("s1", "C:/wt", "worktree");
    const panes = useTerminalsStore.getState().bySession.s1 ?? [];
    expect(panes.map((p) => p.kind)).toEqual(["claude", "shell", "extra", "extra"]);
    expect(panes[2]?.place).toBe("repo");
    expect(new Set(panes.map((p) => p.id)).size).toBe(4);
    expect(registry.openPane).toHaveBeenCalledWith({
      id: panes[2]?.id,
      cwd: "C:/repo",
      onConversation: expect.any(Function) as unknown,
    });

    closeOne("s1", panes[2]?.id ?? "");
    closeOne("s1", "unknown");
    expect(registry.closePane).toHaveBeenCalledTimes(1);
    expect(registry.closePane).toHaveBeenCalledWith(panes[2]?.id);
    expect(useTerminalsStore.getState().bySession.s1?.map((p) => p.id)).toEqual([
      panes[0]?.id,
      panes[1]?.id,
      panes[3]?.id,
    ]);
  });

  it("remembers the conversation a pane reports, in any terminal", () => {
    const { start, addExtra, setResume } = useTerminalsStore.getState();
    start("s1", "C:/wt", "c");
    addExtra("s1", "C:/repo", "repo");
    const extra = useTerminalsStore.getState().bySession.s1?.[2]?.id ?? "";
    setResume("s1", extra, "9efa0b12-0000-4000-8000-000000000001");
    setResume("s1", "unknown", "x");
    const specs = registry.openPane.mock.calls as unknown as [
      { id: string; onConversation: (id: string) => void },
    ][];
    specs.find(([spec]) => spec.id === "s1:claude")?.[0].onConversation("abc-from-output");
    const panes = useTerminalsStore.getState().bySession.s1 ?? [];
    expect(panes.map((p) => p.resume)).toEqual([
      "abc-from-output",
      undefined,
      "9efa0b12-0000-4000-8000-000000000001",
    ]);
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
