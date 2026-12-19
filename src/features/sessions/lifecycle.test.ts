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
vi.mock("@/features/terminals/registry", () => ({
  openPane: vi.fn(),
  closePane: vi.fn(),
  claudeTypedAt: (id: string) => (id === "s1:extra:2" ? 1 : undefined),
}));
vi.mock("@/lib/system", () => ({
  claudeConversationsSince: () => Promise.resolve(["typed-by-hand"]),
}));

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
  subdir: "",
  status: "active",
  conversations: [],
  panes: [],
  layout: "",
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

    it("records the open terminals and their arrangement with the saved session", async () => {
      useTerminalsStore.setState({
        bySession: {
          s1: [
            { id: "s1:claude", kind: "claude" },
            { id: "s1:shell", kind: "shell" },
            { id: "s1:extra:2", kind: "extra", place: "repo", resume: "c-1" },
          ],
        },
        held: {},
      });
      localStorage.setItem("agiorgios.layout.s1", JSON.stringify({ grid: 1 }));
      api.saveSession.mockResolvedValue({ committed: true });
      await saveSessionFlow(session, "C:/wt", true);

      expect(api.updateSession).toHaveBeenCalledWith("s1", {
        status: "saved",
        conversations: [{ paneId: "s1:extra:2", id: "typed-by-hand", kind: "claude" }],
        panes: [
          { id: "s1:claude", kind: "claude", place: undefined },
          { id: "s1:shell", kind: "shell", place: undefined },
          { id: "s1:extra:2", kind: "extra", place: "repo" },
        ],
        layout: JSON.stringify({ grid: 1 }),
      });
    });

    it("keeps the conversation of a terminal where claude was typed by hand", async () => {
      useTerminalsStore.setState({
        bySession: {
          s1: [
            { id: "s1:claude", kind: "claude" },
            { id: "s1:extra:2", kind: "extra", place: "worktree" },
          ],
        },
        held: {},
      });
      api.saveSession.mockResolvedValue({ committed: true });
      await saveSessionFlow(session, "C:/wt", true);

      const patch = api.updateSession.mock.calls[0]?.[1] as Partial<Session>;
      expect(patch.conversations).toEqual([
        { paneId: "s1:extra:2", id: "typed-by-hand", kind: "claude" },
      ]);
    });

    it("keeps what the last save recorded when no terminal was running", async () => {
      useTerminalsStore.setState({ bySession: {}, held: {} });
      api.saveSession.mockResolvedValue({ committed: true });
      await saveSessionFlow(session, "C:/wt", true);
      expect(api.updateSession).toHaveBeenCalledWith("s1", { status: "saved" });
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
