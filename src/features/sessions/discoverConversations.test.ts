import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const system = vi.hoisted(() => ({ claudeConversationsSince: vi.fn() }));
vi.mock("@/lib/system", () => system);
const registry = vi.hoisted(() => ({
  openPane: vi.fn(),
  closePane: vi.fn(),
  claudeTypedAt: vi.fn(),
}));
vi.mock("@/features/terminals/registry", () => registry);

import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { discoverConversations } from "./discoverConversations";
import { useSessionsStore } from "./sessions.store";

const session: Session = {
  id: "s1",
  workspaceId: "w1",
  name: "n",
  repo: "C:/repo",
  branch: "b",
  baseBranch: "main",
  subdir: "",
  status: "active",
  conversations: [{ paneId: "s1:claude", id: "main", kind: "claude" }],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
};

describe("discoverConversations", () => {
  beforeEach(() => {
    system.claudeConversationsSince.mockReset().mockResolvedValue([]);
    registry.claudeTypedAt.mockReset().mockReturnValue(undefined);
    useSessionsStore.setState({ sessions: [session], selectedId: null });
    useTerminalsStore.setState({
      bySession: {
        s1: [
          { id: "s1:claude", kind: "claude" },
          { id: "s1:shell", kind: "shell" },
          { id: "s1:extra:1", kind: "extra", place: "repo" },
          { id: "s1:extra:2", kind: "extra", place: "worktree" },
        ],
      },
      held: {},
    });
  });

  it("finds the conversation of an extra terminal where claude was typed by hand", async () => {
    registry.claudeTypedAt.mockImplementation((id: string) =>
      id === "s1:extra:2" ? 500 : undefined,
    );
    system.claudeConversationsSince.mockResolvedValue(["main", "fresh"]);

    const found = await discoverConversations(session, "C:/wt");

    expect(system.claudeConversationsSince).toHaveBeenCalledTimes(1);
    expect(system.claudeConversationsSince).toHaveBeenCalledWith("C:/wt", 500);
    // "main" already belongs to the Claude pane, so the new one is the extra's.
    expect(found).toEqual([
      { paneId: "s1:claude", id: "main", kind: "claude" },
      { paneId: "s1:extra:2", id: "fresh", kind: "claude" },
    ]);
  });

  it("looks in the repo folder for a terminal opened there", async () => {
    registry.claudeTypedAt.mockImplementation((id: string) =>
      id === "s1:extra:1" ? 7 : undefined,
    );
    await discoverConversations(session, "C:/wt");
    expect(system.claudeConversationsSince).toHaveBeenCalledWith("C:/repo", 7);
  });

  it("gives two terminals in one folder different conversations", async () => {
    registry.claudeTypedAt.mockReturnValue(1);
    system.claudeConversationsSince.mockResolvedValue(["a", "b", "c"]);
    const found = await discoverConversations(session, "C:/wt");
    expect(found.map((c) => [c.paneId, c.id])).toEqual([
      ["s1:claude", "main"],
      ["s1:shell", "a"],
      ["s1:extra:1", "b"],
      ["s1:extra:2", "c"],
    ]);
  });

  it("leaves a terminal alone when it already has a conversation or none was found", async () => {
    registry.claudeTypedAt.mockReturnValue(1);
    system.claudeConversationsSince.mockRejectedValue("boom");
    expect(await discoverConversations(session, "C:/wt")).toEqual(session.conversations);
    expect(registry.claudeTypedAt).toHaveBeenCalled();
  });
});
