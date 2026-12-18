import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ loadStore: vi.fn() }));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  ...api,
}));

import { useConversationsStore } from "./conversations.store";
import { conversation } from "./fixtures";

describe("conversations store", () => {
  beforeEach(() => {
    api.loadStore.mockReset();
    useConversationsStore.setState({ conversations: [] });
  });

  it("loads the conversations from the backend store", async () => {
    api.loadStore.mockResolvedValue({ conversations: [conversation("a")] });
    await useConversationsStore.getState().load();
    expect(useConversationsStore.getState().conversations.map((c) => c.id)).toEqual(["a"]);
  });

  it("keeps what it had when the read fails", async () => {
    useConversationsStore.setState({ conversations: [conversation("a")] });
    api.loadStore.mockRejectedValue({ kind: "io", message: "x" });
    await useConversationsStore.getState().load();
    expect(useConversationsStore.getState().conversations).toHaveLength(1);
  });

  it("adds, replaces and removes", () => {
    const { add, replace, remove } = useConversationsStore.getState();
    add(conversation("a"));
    add(conversation("b"));
    replace(conversation("a", { name: "renamed" }));
    expect(useConversationsStore.getState().conversations.map((c) => c.name)).toEqual([
      "renamed",
      "chat b",
    ]);
    remove("a");
    expect(useConversationsStore.getState().conversations.map((c) => c.id)).toEqual(["b"]);
  });
});
