import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

import { diffChangedFiles, diffFile, diffFingerprint, isDiffError } from "./diff";

describe("diff wrappers", () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it("lists changed files through the command", async () => {
    invoke.mockResolvedValue([]);
    await expect(diffChangedFiles("C:\\wt")).resolves.toEqual([]);
    expect(invoke).toHaveBeenCalledWith("diff_changed_files", { worktree: "C:\\wt" });
  });

  it("sends oldPath as null when absent", async () => {
    invoke.mockResolvedValue({ path: "a", diff: "", binary: false, truncated: false });
    await diffFile("w", "a");
    expect(invoke).toHaveBeenCalledWith("diff_file", { worktree: "w", path: "a", oldPath: null });
  });

  it("forwards oldPath for renames", async () => {
    invoke.mockResolvedValue({});
    await diffFile("w", "new", "old");
    expect(invoke).toHaveBeenCalledWith("diff_file", {
      worktree: "w",
      path: "new",
      oldPath: "old",
    });
  });

  it("returns the fingerprint", async () => {
    invoke.mockResolvedValue("abc");
    await expect(diffFingerprint("w")).resolves.toBe("abc");
    expect(invoke).toHaveBeenCalledWith("diff_fingerprint", { worktree: "w" });
  });

  it("rejects with the typed error from Rust", async () => {
    const err = { kind: "notARepo", message: "x" };
    invoke.mockRejectedValue(err);
    await expect(diffChangedFiles("w")).rejects.toEqual(err);
    expect(isDiffError(err)).toBe(true);
  });

  it("recognizes the error shape serialized by Rust", () => {
    expect(isDiffError({ kind: "notARepo", message: "not a git repository" })).toBe(true);
  });

  it("isDiffError rejects other shapes", () => {
    expect(isDiffError("boom")).toBe(false);
    expect(isDiffError(null)).toBe(false);
    expect(isDiffError({ kind: 1, message: "x" })).toBe(false);
  });
});
