import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({ newSession: vi.fn(), createSession: vi.fn() }));
vi.mock("@/lib/funnel", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/funnel")),
  newSession: api.newSession,
}));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  createSession: api.createSession,
}));

import { openSession } from "./openSession";

const workspace: Workspace = { id: "w1", name: "Work", slug: "work", rule: "careful", presets: [] };
const input = {
  workspace,
  repo: "C:/api",
  base: "main",
  branch: "feat/x",
  mode: "new" as const,
  name: "",
};

describe("openSession", () => {
  beforeEach(() => {
    api.newSession
      .mockReset()
      .mockResolvedValue({ worktree: "C:/wt/x", pull: { kind: "ok" }, notCopied: [] });
    api.createSession.mockReset().mockResolvedValue({ id: "s1", name: "feat/x" });
  });

  it("opens the worktree, then records the session named after the branch", async () => {
    const result = await openSession(input);

    expect(api.newSession).toHaveBeenCalledWith({
      repo: "C:/api",
      workspaceSlug: "work",
      base: "main",
      branch: "feat/x",
      source: { kind: "new" },
      continueOnPullFailure: undefined,
    });
    expect(api.createSession).toHaveBeenCalledWith({
      workspaceId: "w1",
      name: "feat/x",
      repo: "C:/api",
      branch: "feat/x",
      baseBranch: "main",
    });
    expect(result).toEqual({ ok: true, session: { id: "s1", name: "feat/x" } });
  });

  it("asks for the chosen ignored files and warns about the ones left out", async () => {
    api.newSession.mockResolvedValue({ worktree: "C:/wt/x", notCopied: [".env"] });
    const result = await openSession({ ...input, copyIgnored: [".env"] });
    expect(api.newSession.mock.calls[0]?.[0]).toMatchObject({ copyIgnored: [".env"] });
    expect(result.ok ? result.warning : "").toContain(".env");
  });

  it("uses the typed session name and the existing-branch source", async () => {
    await openSession({ ...input, mode: "existing", name: "  Rate limit " });
    expect(api.newSession.mock.calls[0]?.[0]).toMatchObject({ source: { kind: "existing" } });
    expect(api.createSession.mock.calls[0]?.[0]).toMatchObject({ name: "Rate limit" });
  });

  it("reports a failed pull so the user can open from the local base", async () => {
    api.newSession.mockRejectedValue({ kind: "pullFailed", reason: "diverged" });
    const result = await openSession(input);
    expect(result).toMatchObject({ ok: false, pullFailed: true });
    expect(api.createSession).not.toHaveBeenCalled();
    await openSession({ ...input, continueOnPullFailure: true });
    expect(api.newSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ continueOnPullFailure: true }),
    );
  });

  it("explains any other git failure without recording a session", async () => {
    api.newSession.mockRejectedValue({ kind: "branchExists" });
    const result = await openSession(input);
    expect(result).toMatchObject({ ok: false, pullFailed: false });
    expect(result.ok ? "" : result.message).toContain("already exists");
    expect(api.createSession).not.toHaveBeenCalled();
  });

  it("tells where the worktree is when the store refuses the session", async () => {
    api.createSession.mockRejectedValue({ kind: "branchTaken", sessionId: "s0" });
    const result = await openSession(input);
    expect(result.ok ? "" : result.message).toContain("C:/wt/x");
  });

  it("stringifies an error it does not know", async () => {
    api.newSession.mockRejectedValue("boom");
    const result = await openSession(input);
    expect(result).toEqual({ ok: false, message: "boom", pullFailed: false });
  });
});
