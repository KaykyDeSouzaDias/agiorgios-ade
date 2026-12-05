import { beforeEach, describe, expect, it, vi } from "vitest";
import { appMemory, openInVscode } from "./system";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

describe("system wrappers", () => {
  beforeEach(() => invoke.mockReset());

  it("reads the memory of the app", async () => {
    invoke.mockResolvedValue(190_000_000);
    expect(await appMemory()).toBe(190_000_000);
    expect(invoke).toHaveBeenCalledWith("app_memory");
  });

  it("asks to open a session's worktree by its id", async () => {
    invoke.mockResolvedValue(null);
    await openInVscode("s1");
    expect(invoke).toHaveBeenCalledWith("open_in_vscode", { sessionId: "s1" });
  });
});
