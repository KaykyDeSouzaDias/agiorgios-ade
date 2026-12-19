import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({
  conversationConvert: vi.fn(),
  convertConversation: vi.fn(),
  updateConversation: vi.fn(),
  claudeTypedAt: vi.fn(),
  claudeConversationsSince: vi.fn(),
}));
vi.mock("@/lib/conversationConvert", () => ({ conversationConvert: api.conversationConvert }));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  convertConversation: api.convertConversation,
  updateConversation: api.updateConversation,
}));
vi.mock("@/lib/system", () => ({ claudeConversationsSince: api.claudeConversationsSince }));
vi.mock("@/features/terminals/registry", () => ({
  openPane: vi.fn(),
  closePane: vi.fn(),
  claudeTypedAt: api.claudeTypedAt,
}));

import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { convertConversationFlow } from "./convert";
import { useConversationsStore } from "./conversations.store";
import { conversation } from "./fixtures";

const workspace: Workspace = {
  id: "w1",
  name: "Work",
  slug: "work",
  rule: "careful",
  presets: [],
};
const session: Session = {
  id: "s1",
  workspaceId: "w1",
  name: "chat c1",
  repo: "C:/code/app",
  branch: "feat/x",
  baseBranch: "main",
  subdir: "docs",
  status: "active",
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
};
const moved = {
  repo: "C:/code/app",
  worktree: "C:/data/wt/work/app-feat-x",
  subdir: "docs",
  stash: { kind: "moved" },
};

function input(more: Partial<Parameters<typeof convertConversationFlow>[0]> = {}) {
  return {
    conversation: conversation("c1"),
    workspace,
    base: "main",
    branch: "feat/x",
    name: "",
    createInitialCommit: false,
    ...more,
  };
}

describe("convertConversationFlow", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.claudeTypedAt.mockReturnValue(undefined);
    api.conversationConvert.mockResolvedValue(moved);
    api.convertConversation.mockResolvedValue(session);
    api.updateConversation.mockImplementation((_id: string, patch: object) =>
      Promise.resolve({ ...conversation("c1"), ...patch }),
    );
    useConversationsStore.setState({ conversations: [conversation("c1")] });
    useSessionsStore.setState({ sessions: [], selectedId: "c1", openTabs: ["c1"] });
    useTerminalsStore.setState({
      bySession: {
        c1: [
          { id: "c1:claude", kind: "claude" },
          { id: "c1:shell", kind: "shell" },
        ],
      },
      held: {},
    });
  });

  it("moves the repository, swaps the record and opens the new session", async () => {
    const result = await convertConversationFlow(input({ name: " From a chat " }));

    expect(result).toEqual({ ok: true, session, warning: undefined });
    expect(api.conversationConvert).toHaveBeenCalledWith("c1", {
      workspaceSlug: "work",
      base: "main",
      branch: "feat/x",
      createInitialCommit: false,
    });
    expect(api.convertConversation).toHaveBeenCalledWith("c1", {
      workspaceId: "w1",
      name: "From a chat",
      repo: "C:/code/app",
      branch: "feat/x",
      baseBranch: "main",
      subdir: "docs",
    });
    expect(useConversationsStore.getState().conversations).toEqual([]);
    expect(useSessionsStore.getState()).toMatchObject({
      sessions: [session],
      selectedId: "s1",
      openTabs: ["s1"],
    });
    expect(useTerminalsStore.getState().bySession.c1).toBeUndefined();
    expect(useTerminalsStore.getState().held.c1).toBeUndefined();
  });

  it("writes the terminals as they were to the record the session inherits", async () => {
    await convertConversationFlow(input());
    expect(api.updateConversation).toHaveBeenCalledWith(
      "c1",
      expect.objectContaining({
        panes: [
          { id: "c1:claude", kind: "claude" },
          { id: "c1:shell", kind: "shell" },
        ],
      }),
    );
    // Written before the terminals close and before the record is swapped.
    expect(api.updateConversation.mock.invocationCallOrder[0]).toBeLessThan(
      api.convertConversation.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it("finds the Claude id of a terminal where claude was typed by hand", async () => {
    api.claudeTypedAt.mockImplementation((id: string) => (id === "c1:shell" ? 9 : undefined));
    api.claudeConversationsSince.mockResolvedValue(["typed-by-hand"]);

    await convertConversationFlow(input());

    expect(api.claudeConversationsSince).toHaveBeenCalledWith("C:/notes/c1", 9);
    expect(api.updateConversation).toHaveBeenCalledWith(
      "c1",
      expect.objectContaining({
        conversations: [{ paneId: "c1:shell", id: "typed-by-hand", kind: "claude" }],
      }),
    );
  });

  it("tells where the changes are when they could not be applied", async () => {
    api.conversationConvert.mockResolvedValue({
      ...moved,
      stash: { kind: "kept", name: "agiorgios-convert feat/x 1", reason: "conflict" },
    });
    const result = await convertConversationFlow(input());
    expect(result).toMatchObject({ ok: true });
    expect(result.ok && result.warning).toContain("agiorgios-convert feat/x 1");
    // The session exists all the same: its changes are safe in the stash.
    expect(useConversationsStore.getState().conversations).toEqual([]);
  });

  it("keeps the conversation when git refuses, and lets its terminals start again", async () => {
    api.conversationConvert.mockRejectedValue({ kind: "branchExists" });

    const result = await convertConversationFlow(input());

    expect(result).toMatchObject({ ok: false });
    expect(!result.ok && result.message).toMatch(/branch already exists/);
    expect(api.convertConversation).not.toHaveBeenCalled();
    expect(useConversationsStore.getState().conversations).toHaveLength(1);
    expect(useSessionsStore.getState().openTabs).toEqual(["c1"]);
    expect(useTerminalsStore.getState().held.c1).toBeUndefined();
  });

  it("names the worktree when the record could not be swapped", async () => {
    api.convertConversation.mockRejectedValue({ kind: "io", message: "disk" });
    const result = await convertConversationFlow(input());
    expect(result).toMatchObject({ ok: false });
    expect(!result.ok && result.message).toContain("C:/data/wt/work/app-feat-x");
    expect(useConversationsStore.getState().conversations).toHaveLength(1);
  });

  it("passes the user's consent for the initial commit on", async () => {
    await convertConversationFlow(input({ createInitialCommit: true }));
    expect(api.conversationConvert).toHaveBeenCalledWith(
      "c1",
      expect.objectContaining({ createInitialCommit: true }),
    );
  });
});
