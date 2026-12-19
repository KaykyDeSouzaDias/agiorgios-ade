import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

import { invoke } from "@tauri-apps/api/core";
import { conversationConvert, conversationConvertPreview } from "./conversationConvert";

describe("conversationConvert", () => {
  beforeEach(() => vi.mocked(invoke).mockReset());

  it("previews by conversation id, never by path", async () => {
    vi.mocked(invoke).mockResolvedValue({ repo: "C:/code" });
    await conversationConvertPreview("c1");
    expect(invoke).toHaveBeenCalledWith("conversation_convert_preview", { conversationId: "c1" });
  });

  it("converts by conversation id and sends only the user's choices", async () => {
    vi.mocked(invoke).mockResolvedValue({ stash: { kind: "moved" } });
    const request = {
      workspaceSlug: "work",
      base: "main",
      branch: "feat/x",
      createInitialCommit: false,
    };
    await conversationConvert("c1", request);
    expect(invoke).toHaveBeenCalledWith("conversation_convert", {
      conversationId: "c1",
      request,
    });
  });
});
