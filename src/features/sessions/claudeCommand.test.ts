import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const api = vi.hoisted(() => ({ updateSession: vi.fn() }));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  updateSession: api.updateSession,
}));
const system = vi.hoisted(() => ({ claudeConversationExists: vi.fn() }));
vi.mock("@/lib/system", () => system);
vi.mock("@/features/terminals/registry", () => ({ openPane: vi.fn(), closePane: vi.fn() }));

import { claudeCommand } from "./claudeCommand";
import { useSessionsStore } from "./sessions.store";

const base: Session = {
  id: "s1",
  workspaceId: "w1",
  name: "n",
  repo: "C:/api",
  branch: "feat/x",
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

describe("claudeCommand", () => {
  beforeEach(() => {
    api.updateSession.mockReset();
    system.claudeConversationExists.mockReset().mockResolvedValue(true);
    useSessionsStore.setState({ sessions: [base], selectedId: null });
  });

  it("resumes the conversation the session already has", async () => {
    const session = {
      ...base,
      conversations: [{ paneId: "s1:claude", id: "abc", kind: "claude" as const }],
    };
    expect(await claudeCommand(session)).toBe("claude --resume abc");
    expect(api.updateSession).not.toHaveBeenCalled();
  });

  it("ignores the conversation of another terminal when the Claude pane has none", async () => {
    api.updateSession.mockResolvedValue(base);
    const session = {
      ...base,
      conversations: [{ paneId: "s1:extra:3", id: "other", kind: "claude" as const }],
    };
    expect(await claudeCommand(session)).toMatch(/^claude --session-id (?!other)/);
  });

  it("starts the same id again when Claude never saved a transcript for it", async () => {
    system.claudeConversationExists.mockResolvedValue(false);
    const session = {
      ...base,
      conversations: [{ paneId: "s1:claude", id: "abc", kind: "claude" as const }],
    };
    expect(await claudeCommand(session)).toBe("claude --session-id abc");
    expect(api.updateSession).not.toHaveBeenCalled();
  });

  it("resumes when the check itself fails", async () => {
    system.claudeConversationExists.mockRejectedValue("x");
    const session = {
      ...base,
      conversations: [{ paneId: "s1:claude", id: "abc", kind: "claude" as const }],
    };
    expect(await claudeCommand(session)).toBe("claude --resume abc");
  });

  it("begins a conversation under a fresh id and stores it with the session first", async () => {
    api.updateSession.mockImplementation((id: string, patch: Partial<Session>) =>
      Promise.resolve({ ...base, id, ...patch }),
    );
    const command = await claudeCommand(base);

    const patch = api.updateSession.mock.calls[0]?.[1] as Pick<Session, "conversations">;
    const stored = patch.conversations[0];
    expect(stored).toMatchObject({ paneId: "s1:claude", kind: "claude" });
    expect(command).toBe(`claude --session-id ${stored?.id}`);
    expect(useSessionsStore.getState().sessions[0]?.conversations).toHaveLength(1);
  });

  it("does not create two conversations when asked twice at once", async () => {
    api.updateSession.mockImplementation((id: string, patch: Partial<Session>) =>
      Promise.resolve({ ...base, id, ...patch }),
    );
    const [a, b] = await Promise.all([claudeCommand(base), claudeCommand(base)]);
    expect(a).toBe(b);
    expect(api.updateSession).toHaveBeenCalledTimes(1);
  });

  it("still starts Claude when the store cannot record the conversation", async () => {
    api.updateSession.mockRejectedValue({ kind: "io", message: "disk" });
    expect(await claudeCommand(base)).toMatch(/^claude --session-id /);
  });
});
