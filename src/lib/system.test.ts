import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  appMemory,
  claudeConversationExists,
  claudeConversationsSince,
  openInVscode,
  revealSessionFolder,
} from "./system";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

describe("system wrappers", () => {
  beforeEach(() => invoke.mockReset());

  it("reads the memory of the app", async () => {
    invoke.mockResolvedValue(190_000_000);
    expect(await appMemory()).toBe(190_000_000);
    expect(invoke).toHaveBeenCalledWith("app_memory");
  });

  it("asks whether a Claude conversation was saved", async () => {
    invoke.mockResolvedValue(true);
    expect(await claudeConversationExists("abc")).toBe(true);
    expect(invoke).toHaveBeenCalledWith("claude_conversation_exists", { id: "abc" });
  });

  it("asks which conversations Claude started in a folder since a moment", async () => {
    invoke.mockResolvedValue(["a"]);
    expect(await claudeConversationsSince("C:/wt", 5)).toEqual(["a"]);
    expect(invoke).toHaveBeenCalledWith("claude_conversations_since", { cwd: "C:/wt", sinceMs: 5 });
  });

  it("asks to open a session's worktree by its id", async () => {
    invoke.mockResolvedValue(null);
    await openInVscode("s1");
    expect(invoke).toHaveBeenCalledWith("open_in_vscode", { sessionId: "s1" });
  });

  it("asks to show a session's folder in the file manager by its id", async () => {
    invoke.mockResolvedValue(null);
    await revealSessionFolder("s1");
    expect(invoke).toHaveBeenCalledWith("reveal_session_folder", { sessionId: "s1" });
  });
});
