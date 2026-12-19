import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const api = vi.hoisted(() => ({ updateSession: vi.fn() }));
vi.mock("@/lib/store", () => ({ updateSession: api.updateSession }));
vi.mock("@/features/terminals/registry", () => ({ openPane: vi.fn(), closePane: vi.fn() }));

import { writeLayout } from "@/features/terminals/dockLayout";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import "./autosave";
import { useSessionsStore } from "./sessions.store";

const session: Session = {
  id: "s1",
  workspaceId: "w1",
  name: "API",
  repo: "C:/api",
  branch: "feat/a",
  baseBranch: "main",
  subdir: "",
  status: "active",
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
};

const claude = { id: "s1:claude", kind: "claude" as const };
const shell = { id: "s1:shell", kind: "shell" as const };

describe("autosave", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    api.updateSession.mockReset();
    api.updateSession.mockImplementation((_id: string, patch: Partial<Session>) =>
      Promise.resolve({ ...session, ...patch }),
    );
    useSessionsStore.setState({ sessions: [session] });
    useTerminalsStore.setState({ bySession: { s1: [claude, shell] }, held: {} });
  });

  afterEach(() => vi.useRealTimers());

  it("records the terminals and their arrangement once the user stops moving cards", async () => {
    writeLayout("s1", { grid: 1 });
    writeLayout("s1", { grid: 2 });
    expect(api.updateSession).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.updateSession).toHaveBeenCalledTimes(1);
    expect(api.updateSession).toHaveBeenCalledWith("s1", {
      panes: [
        { id: "s1:claude", kind: "claude" },
        { id: "s1:shell", kind: "shell" },
      ],
      layout: JSON.stringify({ grid: 2 }),
    });
    expect(useSessionsStore.getState().sessions[0]?.layout).toBe(JSON.stringify({ grid: 2 }));
  });

  it("records a terminal that opens", async () => {
    useTerminalsStore.setState({
      bySession: { s1: [claude, shell, { id: "s1:extra:1", kind: "extra", place: "repo" }] },
    });
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.updateSession).toHaveBeenCalledTimes(1);
    const [, patch] = api.updateSession.mock.calls[0] as [string, Partial<Session>];
    expect(patch.panes).toContainEqual({ id: "s1:extra:1", kind: "extra", place: "repo" });
  });

  it("writes nothing when the record already matches", async () => {
    useSessionsStore.setState({
      sessions: [
        {
          ...session,
          panes: [
            { id: "s1:claude", kind: "claude" },
            { id: "s1:shell", kind: "shell" },
          ],
          layout: JSON.stringify({ grid: 1 }),
        },
      ],
    });
    writeLayout("s1", { grid: 1 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.updateSession).not.toHaveBeenCalled();
  });

  it("leaves a session that is being saved, or is saved, to its own flow", async () => {
    useTerminalsStore.setState({ held: { s1: true } });
    writeLayout("s1", { grid: 1 });
    await vi.advanceTimersByTimeAsync(1000);
    useTerminalsStore.setState({ held: {} });
    useSessionsStore.setState({ sessions: [{ ...session, status: "saved" }] });
    writeLayout("s1", { grid: 2 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.updateSession).not.toHaveBeenCalled();
  });

  it("writes nothing when no terminal runs", async () => {
    useTerminalsStore.setState({ bySession: {} });
    writeLayout("s1", { grid: 1 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.updateSession).not.toHaveBeenCalled();
  });

  it("survives a failed write", async () => {
    api.updateSession.mockRejectedValueOnce(new Error("disk"));
    writeLayout("s1", { grid: 1 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.updateSession).toHaveBeenCalledTimes(1);
    expect(useSessionsStore.getState().sessions[0]?.layout).toBe("");
  });
});
