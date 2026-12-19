import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

import { invoke } from "@tauri-apps/api/core";
import { conversationGitState } from "./conversationGit";

describe("conversationGit", () => {
  beforeEach(() => vi.mocked(invoke).mockReset());

  it("asks by conversation id, never by path", async () => {
    vi.mocked(invoke).mockResolvedValue({ kind: "none" });
    expect(await conversationGitState("c1")).toEqual({ kind: "none" });
    expect(invoke).toHaveBeenCalledWith("conversation_git_state", { conversationId: "c1" });
  });
});
