import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const api = vi.hoisted(() => ({ updateSession: vi.fn() }));
vi.mock("@/lib/store", () => ({ updateSession: api.updateSession }));
vi.mock("@/features/terminals/registry", () => ({ openPane: vi.fn(), closePane: vi.fn() }));

import { useTerminalsStore } from "@/features/terminals/terminals.store";
import "./recordConversations";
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
  conversations: [{ paneId: "s1:claude", id: "first", kind: "claude" }],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
};

describe("recordConversations", () => {
  beforeEach(() => {
    api.updateSession.mockReset();
    useSessionsStore.setState({ sessions: [session] });
    useTerminalsStore.setState({
      bySession: {
        s1: [
          { id: "s1:claude", kind: "claude" },
          { id: "s1:extra:1", kind: "extra" },
        ],
      },
    });
  });

  it("keeps the conversation of an extra terminal with the session", async () => {
    api.updateSession.mockImplementation((_id: string, patch: Partial<Session>) =>
      Promise.resolve({ ...session, ...patch }),
    );
    useTerminalsStore.getState().setResume("s1", "s1:extra:1", "second");
    await vi.waitFor(() => expect(api.updateSession).toHaveBeenCalledTimes(1));
    expect(api.updateSession).toHaveBeenCalledWith("s1", {
      conversations: [
        { paneId: "s1:claude", id: "first", kind: "claude" },
        { paneId: "s1:extra:1", id: "second", kind: "claude" },
      ],
    });
  });

  it("writes nothing for a conversation the session already holds", async () => {
    useTerminalsStore.getState().setResume("s1", "s1:claude", "first");
    await Promise.resolve();
    await Promise.resolve();
    expect(api.updateSession).not.toHaveBeenCalled();
  });
});
