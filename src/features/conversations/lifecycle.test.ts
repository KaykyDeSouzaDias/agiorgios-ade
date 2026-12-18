import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  pickFolder: vi.fn(),
  createConversation: vi.fn(),
  deleteConversation: vi.fn(),
}));
vi.mock("@/lib/dialog", () => ({ pickFolder: api.pickFolder }));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  createConversation: api.createConversation,
  deleteConversation: api.deleteConversation,
}));
vi.mock("@/features/terminals/registry", () => ({ openPane: vi.fn(), closePane: vi.fn() }));

import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { useConversationsStore } from "./conversations.store";
import { conversation } from "./fixtures";
import { deleteConversationFlow, startConversation } from "./lifecycle";

describe("conversation lifecycle", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    useConversationsStore.setState({ conversations: [] });
    useSessionsStore.setState({ sessions: [], selectedId: null, openTabs: [] });
    useTerminalsStore.setState({ bySession: {}, held: {} });
  });

  it("creates the conversation in the folder the user picked and opens its tab", async () => {
    const made = conversation("c1");
    api.pickFolder.mockResolvedValue("C:/notes/c1");
    api.createConversation.mockResolvedValue(made);

    const result = await startConversation();

    expect(result).toEqual({ ok: true, conversation: made });
    expect(api.createConversation).toHaveBeenCalledWith({ folder: "C:/notes/c1" });
    expect(useConversationsStore.getState().conversations).toEqual([made]);
    expect(useSessionsStore.getState()).toMatchObject({ selectedId: "c1", openTabs: ["c1"] });
  });

  it("does nothing when the folder picker is cancelled", async () => {
    api.pickFolder.mockResolvedValue(null);
    expect(await startConversation()).toMatchObject({ ok: false, cancelled: true });
    expect(api.createConversation).not.toHaveBeenCalled();
  });

  it("says why the backend refused the folder", async () => {
    api.pickFolder.mockResolvedValue("C:/gone");
    api.createConversation.mockRejectedValue({
      kind: "validation",
      field: "folder",
      message: "not an existing folder",
    });
    const result = await startConversation();
    expect(result).toMatchObject({ ok: false });
    expect(!result.ok && result.message).toContain("not an existing folder");
    expect(useConversationsStore.getState().conversations).toEqual([]);
  });

  it("deletes the record, closes its tab and its terminals, and never the folder", async () => {
    const made = conversation("c1");
    useConversationsStore.setState({ conversations: [made] });
    useSessionsStore.setState({ selectedId: "c1", openTabs: ["c1"] });
    useTerminalsStore.setState({ bySession: { c1: [{ id: "c1:claude", kind: "claude" }] } });
    api.deleteConversation.mockResolvedValue(null);

    expect(await deleteConversationFlow(made)).toEqual({ ok: true });

    expect(api.deleteConversation).toHaveBeenCalledWith("c1");
    expect(useConversationsStore.getState().conversations).toEqual([]);
    expect(useSessionsStore.getState()).toMatchObject({ selectedId: null, openTabs: [] });
    expect(useTerminalsStore.getState().bySession.c1).toBeUndefined();
    expect(useTerminalsStore.getState().held.c1).toBeUndefined();
  });

  it("keeps the conversation when the backend cannot delete it", async () => {
    const made = conversation("c1");
    useConversationsStore.setState({ conversations: [made] });
    api.deleteConversation.mockRejectedValue({ kind: "io", message: "disk" });
    const result = await deleteConversationFlow(made);
    expect(result).toMatchObject({ ok: false });
    expect(useConversationsStore.getState().conversations).toEqual([made]);
    expect(useTerminalsStore.getState().held.c1).toBeUndefined();
  });
});
