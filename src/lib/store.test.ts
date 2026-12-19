import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

import * as store from "./store";

describe("store wrappers", () => {
  beforeEach(() => invoke.mockReset());

  it("forwards each call to its command with the argument names Rust expects", async () => {
    invoke.mockResolvedValue(undefined);
    await store.loadStore();
    await store.createWorkspace({ name: "Work", rule: "careful" });
    await store.updateWorkspace("w1", { rule: "free" });
    await store.deleteWorkspace("w1");
    const session = { workspaceId: "w1", name: "n", repo: "r", branch: "b", baseBranch: "main" };
    await store.createSession(session);
    await store.updateSession("s1", { notes: "x" });
    await store.deleteSession("s1");
    const target = {
      workspaceId: "w1",
      name: "n",
      repo: "r",
      branch: "b",
      baseBranch: "main",
      subdir: "docs",
    };
    await store.convertConversation("c1", target);
    await store.worktreePath("s1");
    await store.previewWorktree("w1", "C:/api", "b");
    expect(invoke.mock.calls).toEqual([
      ["store_snapshot"],
      ["store_create_workspace", { input: { name: "Work", rule: "careful" } }],
      ["store_update_workspace", { id: "w1", patch: { rule: "free" } }],
      ["store_delete_workspace", { id: "w1" }],
      ["store_create_session", { input: session }],
      ["store_update_session", { id: "s1", patch: { notes: "x" } }],
      ["store_delete_session", { id: "s1" }],
      ["store_convert_conversation", { id: "c1", target }],
      ["store_worktree_path", { sessionId: "s1" }],
      ["store_preview_worktree", { workspaceId: "w1", repo: "C:/api", branch: "b" }],
    ]);
  });

  it("recognizes typed store errors and nothing else", () => {
    expect(store.isStoreError({ kind: "branchTaken", sessionId: "s1" })).toBe(true);
    expect(store.isStoreError({ kind: "other" })).toBe(false);
    expect(store.isStoreError("boom")).toBe(false);
    expect(store.isStoreError(null)).toBe(false);
  });
});
