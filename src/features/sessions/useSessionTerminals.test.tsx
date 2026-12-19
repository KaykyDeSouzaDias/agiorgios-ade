import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const system = vi.hoisted(() => ({ claudeConversationExists: vi.fn() }));
vi.mock("@/lib/system", () => system);
const registry = vi.hoisted(() => ({ openPane: vi.fn(), closePane: vi.fn() }));
vi.mock("@/features/terminals/registry", () => registry);

import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { useSessionsStore } from "./sessions.store";
import { useSessionTerminals } from "./useSessionTerminals";

const saved: Session = {
  id: "s1",
  workspaceId: "w1",
  name: "n",
  repo: "C:/repo",
  branch: "feat/x",
  baseBranch: "main",
  subdir: "",
  status: "active",
  conversations: [
    { paneId: "s1:claude", id: "main-id", kind: "claude" },
    { paneId: "s1:extra:4", id: "extra-id", kind: "claude" },
  ],
  panes: [
    { id: "s1:claude", kind: "claude" },
    { id: "s1:shell", kind: "shell" },
    { id: "s1:extra:4", kind: "extra", place: "repo" },
    { id: "s1:extra:5", kind: "extra", place: "worktree" },
  ],
  layout: JSON.stringify({ grid: "saved" }),
  notes: "",
  createdAt: 1,
  updatedAt: 1,
};

describe("useSessionTerminals on resume", () => {
  beforeEach(() => {
    localStorage.clear();
    registry.openPane.mockReset();
    system.claudeConversationExists.mockReset().mockResolvedValue(true);
    useTerminalsStore.setState({ bySession: {}, held: {} });
    useSessionsStore.setState({ sessions: [saved], selectedId: null });
  });

  it("reopens every terminal the session was saved with, in the same place, with its conversation", async () => {
    renderHook(() => {
      useSessionTerminals("s1", true, "C:/wt");
    });

    await waitFor(() => {
      expect(useTerminalsStore.getState().bySession.s1).toHaveLength(4);
    });
    const panes = useTerminalsStore.getState().bySession.s1 ?? [];
    expect(panes.map((p) => [p.id, p.kind, p.place])).toEqual([
      ["s1:claude", "claude", undefined],
      ["s1:shell", "shell", undefined],
      ["s1:extra:4", "extra", "repo"],
      ["s1:extra:5", "extra", "worktree"],
    ]);
  });

  it("types the saved conversation into the terminal that held it", async () => {
    renderHook(() => {
      useSessionTerminals("s1", true, "C:/wt");
    });
    await waitFor(() => {
      expect(registry.openPane).toHaveBeenCalledTimes(4);
    });
    expect(registry.openPane).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s1:claude", startup: "claude --resume main-id" }),
    );
    expect(registry.openPane).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "s1:extra:4",
        cwd: "C:/repo",
        startup: "claude --resume extra-id",
      }),
    );
    expect(registry.openPane).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s1:extra:5", cwd: "C:/wt", startup: undefined }),
    );
  });

  it("opens the terminals in the subfolder a moved conversation was in", async () => {
    useSessionsStore.setState({ sessions: [{ ...saved, subdir: "docs/guide" }] });
    renderHook(() => {
      useSessionTerminals("s1", true, "C:\\wt\\repo-x");
    });
    await waitFor(() => {
      expect(registry.openPane).toHaveBeenCalledTimes(4);
    });
    const cwds = registry.openPane.mock.calls.map((call) => (call[0] as { cwd: string }).cwd);
    // The repo folder is still the repo; everything else opens in the subfolder of the worktree.
    expect(cwds).toEqual([
      "C:\\wt\\repo-x\\docs\\guide",
      "C:\\wt\\repo-x\\docs\\guide",
      "C:/repo",
      "C:\\wt\\repo-x\\docs\\guide",
    ]);
  });

  it("puts the saved arrangement back for the dock to read", async () => {
    renderHook(() => {
      useSessionTerminals("s1", true, "C:/wt");
    });
    await waitFor(() => {
      expect(useTerminalsStore.getState().bySession.s1).toBeDefined();
    });
    expect(JSON.parse(localStorage.getItem("agiorgios.layout.s1") ?? "null")).toEqual({
      grid: "saved",
    });
  });
});
