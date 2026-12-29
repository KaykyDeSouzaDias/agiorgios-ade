import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  gitBranches,
  isFunnelError,
  isSaveError,
  newSession,
  repoIgnoredFiles,
  resumeSession,
  sessionIgnoredFiles,
  saveSession,
  sessionHealth,
} from "./funnel";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

describe("funnel wrappers", () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it("newSession sends the typed request and returns the pull outcome", async () => {
    invoke.mockResolvedValue({ worktree: "C:/r/wt/w/api-x", pull: { kind: "ok" } });
    const request = { repo: "C:/api", workspaceSlug: "w", base: "main", branch: "x" };

    const result = await newSession(request);

    expect(invoke).toHaveBeenCalledWith("new_session", { request });
    expect(result.pull).toEqual({ kind: "ok" });
  });

  it("repoIgnoredFiles asks about the repo folder", async () => {
    invoke.mockResolvedValue([".env"]);
    await expect(repoIgnoredFiles("C:/api")).resolves.toEqual([".env"]);
    expect(invoke).toHaveBeenCalledWith("repo_ignored_files", { repo: "C:/api" });
  });

  it("surfaces the typed error the Rust side rejects with", async () => {
    const typed = Object.assign(new Error("pull failed"), {
      kind: "pullFailed",
      reason: "not possible to fast-forward",
    });
    invoke.mockRejectedValue(typed);
    const request = { repo: "r", workspaceSlug: "w", base: "main", branch: "b" };

    const error = await newSession(request).catch((e: unknown) => e);
    expect(error).toMatchObject({
      kind: "pullFailed",
      reason: "not possible to fast-forward",
    });
  });

  it("resumeSession, saveSession and sessionHealth call their commands", async () => {
    invoke.mockResolvedValue({});
    await resumeSession({
      repo: "r",

      workspaceSlug: "w",
      branch: "b",
      prepareCommand: "pnpm i",
    });
    await saveSession({ repo: "r", worktree: "t", sessionName: "n", acceptIgnoredLoss: true });
    await sessionHealth({ repo: "r", worktree: "t", branch: "b", nowUnix: 1 });

    expect(invoke.mock.calls.map((call: unknown[]) => call[0] as string)).toEqual([
      "resume_session",
      "save_session",
      "session_health",
    ]);
    expect(invoke.mock.calls[1]?.[1]).toEqual({
      request: { repo: "r", worktree: "t", sessionName: "n", acceptIgnoredLoss: true },
    });
  });

  it("gitBranches asks for the repo's local branches", async () => {
    invoke.mockResolvedValue({ current: "main", branches: ["main"] });
    expect(await gitBranches("C:/api")).toEqual({ current: "main", branches: ["main"] });
    expect(invoke).toHaveBeenCalledWith("git_branches", { repo: "C:/api" });
  });

  it("sessionIgnoredFiles lists what Save would delete", async () => {
    invoke.mockResolvedValue([".env"]);
    expect(await sessionIgnoredFiles("C:/wt")).toEqual([".env"]);
    expect(invoke).toHaveBeenCalledWith("session_ignored_files", { worktree: "C:/wt" });
  });

  it("recognises the typed errors and nothing else", () => {
    expect(isFunnelError({ kind: "branchCheckedOut", path: "p" })).toBe(true);
    expect(isFunnelError({ kind: "ignoredFiles", paths: [] })).toBe(false);
    expect(isFunnelError(new Error("x"))).toBe(false);
    expect(isFunnelError(null)).toBe(false);
    expect(isSaveError({ kind: "ignoredFiles", paths: [".env"] })).toBe(true);
    expect(isSaveError({ kind: "pullFailed", reason: "r" })).toBe(false);
  });
});
