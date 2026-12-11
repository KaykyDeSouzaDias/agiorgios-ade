import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({
  saveSession: vi.fn(),
  resumeSession: vi.fn(),
  updateSession: vi.fn(),
  deleteSession: vi.fn(),
  closePanes: vi.fn(),
}));
vi.mock("@/lib/funnel", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/funnel")),
  saveSession: api.saveSession,
  resumeSession: api.resumeSession,
}));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  updateSession: api.updateSession,
  deleteSession: api.deleteSession,
}));
vi.mock("@/features/terminals/registry", () => ({ openPane: vi.fn(), closePane: vi.fn() }));

import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { deleteSessionFlow, resumeSessionFlow, saveSessionFlow } from "./lifecycle";
import { useSessionsStore } from "./sessions.store";

const session: Session = {
  id: "s1",
  workspaceId: "w1",
  name: "Rate limit",
  repo: "C:\\repos\\api",
  branch: "feat/x",
  baseBranch: "main",
  status: "active",
  conversations: [],
  notes: "",
  createdAt: 1,
  updatedAt: 1,
};
const workspace: Workspace = {
  id: "w1",
  name: "Work",
  slug: "work",
  rule: "careful",
  presets: [{ name: "api", path: "c:/repos/api/", preparationCommand: "pnpm i" }],
};

describe("session lifecycle", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.updateSession.mockImplementation((id: string, patch: Partial<Session>) =>
      Promise.resolve({ ...session, id, ...patch }),
    );
    useSessionsStore.setState({ sessions: [session], selectedId: "s1" });
    useTerminalsStore.setState({
      bySession: { s1: [{ id: "s1:claude", kind: "claude" }] },
      held: {},
    });
  });

  describe("save", () => {
    it("closes the terminals, saves the worktree and records the session as saved", async () => {
      api.saveSession.mockResolvedValue({ committed: true });
      const result = await saveSessionFlow(session, "C:/wt", true);

      expect(result).toEqual({ ok: true });
      expect(useTerminalsStore.getState().bySession.s1).toBeUndefined();
      expect(api.saveSession).toHaveBeenCalledWith({
        repo: session.repo,
        worktree: "C:/wt",
        sessionName: "Rate limit",
        acceptIgnoredLoss: true,
      });
      expect(useSessionsStore.getState().sessions[0]?.status).toBe("saved");
    });

    it("keeps the terminals from restarting while the folder is removed, then lets them back", async () => {
      let held: boolean | undefined;
      api.saveSession.mockImplementation(() => {
        held = useTerminalsStore.getState().held.s1;
        return Promise.reject(Object.assign(new Error("locked"), { kind: "git" }));
      });
      await saveSessionFlow(session, "C:/wt", false);
      expect(held).toBe(true);
      expect(useTerminalsStore.getState().held.s1).toBeUndefined();
    });

    it("hands back the ignored files the folder gained, without recording anything", async () => {
      api.saveSession.mockRejectedValue({ kind: "ignoredFiles", paths: [".env"] });
      const result = await saveSessionFlow(session, "C:/wt", false);
      expect(result).toMatchObject({ ok: false, ignored: [".env"] });
      expect(api.updateSession).not.toHaveBeenCalled();
      expect(useSessionsStore.getState().sessions[0]?.status).toBe("active");
    });

    it("passes along the files left in a folder that is no longer a worktree", async () => {
      api.saveSession.mockRejectedValue({
        kind: "notAWorktree",
        path: "C:/wt",
        leftovers: ["bash.exe.stackdump"],
      });
      const result = await saveSessionFlow(session, "C:/wt", false);
      expect(result).toMatchObject({ ok: false, leftovers: ["bash.exe.stackdump"] });
    });

    it("reports a git failure in pt-BR", async () => {
      api.saveSession.mockRejectedValue({ kind: "git", message: "locked" });
      const result = await saveSessionFlow(session, "C:/wt", false);
      expect(result).toMatchObject({ ok: false, ignored: undefined });
      expect(result.ok ? "" : result.message).toContain("locked");
    });
  });

  describe("resume", () => {
    it("recreates the worktree with the preset's preparation command and marks it active", async () => {
      api.resumeSession.mockResolvedValue({
        worktree: "C:/wt",
        prepare: { kind: "ok", output: "" },
      });
      const saved = { ...session, status: "saved" as const };
      const result = await resumeSessionFlow(saved, workspace);

      expect(result).toEqual({ ok: true });
      expect(api.resumeSession).toHaveBeenCalledWith({
        repo: session.repo,
        workspaceSlug: "work",
        branch: "feat/x",
        prepareCommand: "pnpm i",
      });
      expect(useSessionsStore.getState().sessions[0]?.status).toBe("active");
    });

    it("sends an empty command when the repo has no preset, and warns when preparation fails", async () => {
      api.resumeSession.mockResolvedValue({
        worktree: "C:/wt",
        prepare: { kind: "failed", reason: "exit 1" },
      });
      const result = await resumeSessionFlow(session, { ...workspace, presets: [] });
      expect(api.resumeSession.mock.calls[0]?.[0]).toMatchObject({ prepareCommand: "" });
      expect(result).toMatchObject({ ok: true });
      expect(result.ok ? result.warning : "").toContain("exit 1");
    });

    it("explains a refusal and does not mark the session active", async () => {
      api.resumeSession.mockRejectedValue({ kind: "pathExists", path: "C:/wt" });
      const saved = { ...session, status: "saved" as const };
      const result = await resumeSessionFlow(saved, workspace);
      expect(result.ok ? "" : result.message).toContain("C:/wt");
      expect(api.updateSession).not.toHaveBeenCalled();
    });

    it("needs the workspace", async () => {
      const result = await resumeSessionFlow(session, undefined);
      expect(result).toMatchObject({ ok: false });
      expect(api.resumeSession).not.toHaveBeenCalled();
    });
  });

  describe("delete", () => {
    it("removes the record and leaves the screen", async () => {
      api.deleteSession.mockResolvedValue(null);
      expect(await deleteSessionFlow(session)).toEqual({ ok: true });
      expect(api.deleteSession).toHaveBeenCalledWith("s1");
      expect(useSessionsStore.getState().sessions).toEqual([]);
      expect(useSessionsStore.getState().selectedId).toBeNull();
    });

    it("keeps the session when the store refuses", async () => {
      api.deleteSession.mockRejectedValue({ kind: "io", message: "disk" });
      const result = await deleteSessionFlow(session);
      expect(result).toMatchObject({ ok: false });
      expect(useSessionsStore.getState().sessions).toHaveLength(1);
    });

    it("stringifies an error it does not know", async () => {
      api.deleteSession.mockRejectedValue("boom");
      expect(await deleteSessionFlow(session)).toEqual({ ok: false, message: "boom" });
    });
  });
});
