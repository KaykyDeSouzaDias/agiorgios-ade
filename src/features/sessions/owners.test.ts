import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const api = vi.hoisted(() => ({ updateSession: vi.fn(), updateConversation: vi.fn() }));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  ...api,
}));
vi.mock("@/features/terminals/registry", () => ({ openPane: vi.fn(), closePane: vi.fn() }));

import { useConversationsStore } from "@/features/conversations/conversations.store";
import { conversation } from "@/features/conversations/fixtures";
import { writeLayout } from "@/features/terminals/dockLayout";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import "./autosave";
import { findOwner } from "./owners";
import { useSessionsStore } from "./sessions.store";

const session: Session = {
  id: "s1",
  workspaceId: "w1",
  name: "API",
  repo: "C:/api",
  branch: "feat/a",
  baseBranch: "main",
  subdir: "",
  status: "saved",
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
};

describe("terminal owners", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    Object.values(api).forEach((m) => m.mockReset());
    api.updateSession.mockImplementation((_id: string, patch: object) =>
      Promise.resolve({ ...session, ...patch }),
    );
    api.updateConversation.mockImplementation((_id: string, patch: object) =>
      Promise.resolve({ ...conversation("c1"), ...patch }),
    );
    useSessionsStore.setState({ sessions: [session] });
    useConversationsStore.setState({ conversations: [conversation("c1")] });
    useTerminalsStore.setState({ bySession: {}, held: {} });
  });
  afterEach(() => vi.useRealTimers());

  it("finds a session or a conversation by id, and nothing for an unknown one", () => {
    expect(findOwner("s1")).toMatchObject({ active: false });
    expect(findOwner("c1")).toMatchObject({ active: true });
    expect(findOwner("nope")).toBeUndefined();
  });

  it("writes a conversation's changes to its own record, not to a session's", async () => {
    await findOwner("c1")?.persist({ layout: "{}" });
    expect(api.updateConversation).toHaveBeenCalledWith("c1", { layout: "{}" });
    expect(useConversationsStore.getState().conversations[0]?.layout).toBe("{}");
    expect(api.updateSession).not.toHaveBeenCalled();
  });

  it("autosaves the terminals of a conversation as they change", async () => {
    useTerminalsStore.setState({
      bySession: {
        c1: [
          { id: "c1:claude", kind: "claude" },
          { id: "c1:shell", kind: "shell" },
        ],
      },
    });
    writeLayout("c1", { grid: "x" });
    await vi.advanceTimersByTimeAsync(1000);

    expect(api.updateConversation).toHaveBeenCalledWith(
      "c1",
      expect.objectContaining({
        panes: [
          { id: "c1:claude", kind: "claude" },
          { id: "c1:shell", kind: "shell" },
        ],
        layout: JSON.stringify({ grid: "x" }),
      }),
    );
    expect(api.updateSession).not.toHaveBeenCalled();
  });
});
