import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({
  saveSessionFlow: vi.fn(),
  openSession: vi.fn(),
  updateWorkspace: vi.fn(),
}));
vi.mock("./lifecycle", () => ({ saveSessionFlow: api.saveSessionFlow }));
vi.mock("./openSession", () => ({ openSession: api.openSession }));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  updateWorkspace: api.updateWorkspace,
}));

import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { queueCreate, queueSave } from "./queue";
import {
  lockedSessionIds,
  pendingCreations,
  unreadCount,
  useQueueStore,
  type CreateRequest,
} from "./queue.store";
import { useSessionsStore } from "./sessions.store";

const make = (id: string): Session => ({
  id,
  workspaceId: "w1",
  name: `Session ${id}`,
  repo: "C:/repos/api",
  branch: `feat/${id}`,
  baseBranch: "main",
  subdir: "",
  status: "active",
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
});

const statuses = () => useQueueStore.getState().jobs.map((j) => j.status);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("session queue: save", () => {
  beforeEach(() => {
    api.saveSessionFlow.mockReset();
    useQueueStore.setState({ jobs: [] });
    useSessionsStore.setState({
      sessions: [],
      selectedId: "a",
      openTabs: ["a", "b"],
      mosaic: false,
    });
  });

  it("closes the session's tab, locks it and saves in the background", async () => {
    let finish: (value: { ok: true }) => void = () => {};
    api.saveSessionFlow.mockReturnValue(new Promise((resolve) => (finish = resolve)));

    expect(queueSave(make("a"), "C:/wt/a", true)).toBe(true);

    expect(useSessionsStore.getState().openTabs).toEqual(["b"]);
    expect(useSessionsStore.getState().selectedId).toBeNull();
    expect(statuses()).toEqual(["running"]);
    expect(lockedSessionIds(useQueueStore.getState().jobs).has("a")).toBe(true);
    expect(api.saveSessionFlow).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a" }),
      "C:/wt/a",
      true,
    );

    finish({ ok: true });
    await settle();
    const [job] = useQueueStore.getState().jobs;
    expect(job).toMatchObject({ status: "done", toast: true, seen: false });
    expect(lockedSessionIds(useQueueStore.getState().jobs).size).toBe(0);
  });

  it("saves one at a time, in the order they were queued", async () => {
    const releases: Array<(value: { ok: true }) => void> = [];
    api.saveSessionFlow.mockImplementation(() => new Promise((resolve) => releases.push(resolve)));

    queueSave(make("a"), "C:/wt/a", false);
    queueSave(make("b"), "C:/wt/b", false);
    expect(statuses()).toEqual(["running", "queued"]);
    expect(api.saveSessionFlow).toHaveBeenCalledTimes(1);

    releases[0]?.({ ok: true });
    await settle();
    expect(statuses()).toEqual(["done", "running"]);
    releases[1]?.({ ok: true });
    await settle();
    expect(statuses()).toEqual(["done", "done"]);
  });

  it("ignores a session that is already waiting or saving", async () => {
    let finish: (value: { ok: true }) => void = () => {};
    api.saveSessionFlow.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    expect(queueSave(make("a"), "C:/wt/a", false)).toBe(true);
    expect(queueSave(make("a"), "C:/wt/a", false)).toBe(false);
    expect(useQueueStore.getState().jobs).toHaveLength(1);
    // The runner is shared by the whole app: let it finish so the next test starts idle.
    finish({ ok: true });
    await settle();
  });

  it("keeps the reason and the leftovers of a failed save and unlocks the session", async () => {
    api.saveSessionFlow.mockResolvedValue({ ok: false, message: "locked", leftovers: ["x.dmp"] });
    queueSave(make("a"), "C:/wt/a", false);
    await settle();
    const [job] = useQueueStore.getState().jobs;
    expect(job).toMatchObject({ status: "failed", message: "locked", leftovers: ["x.dmp"] });
    expect(lockedSessionIds(useQueueStore.getState().jobs).size).toBe(0);
  });

  it("counts what is running or unseen, and clears what finished", async () => {
    api.saveSessionFlow.mockResolvedValue({ ok: true });
    queueSave(make("a"), "C:/wt/a", false);
    await settle();
    expect(unreadCount(useQueueStore.getState().jobs)).toBe(1);

    useQueueStore.getState().markSeen();
    expect(unreadCount(useQueueStore.getState().jobs)).toBe(0);

    useQueueStore.getState().clearFinished();
    expect(useQueueStore.getState().jobs).toEqual([]);
  });

  it("allows saving again a session whose earlier save finished", async () => {
    api.saveSessionFlow.mockResolvedValue({ ok: true });
    queueSave(make("a"), "C:/wt/a", false);
    await settle();
    expect(queueSave(make("a"), "C:/wt/a", false)).toBe(true);
    await settle();
    expect(useQueueStore.getState().jobs).toHaveLength(1);
  });
});

const workspace: Workspace = {
  id: "w1",
  name: "Work",
  slug: "work",
  rule: "careful",
  presets: [],
};

const request = (branch: string, extra: Partial<CreateRequest> = {}): CreateRequest => ({
  workspaceId: "w1",
  repo: "C:/repos/api",
  base: "main",
  branch,
  mode: "new",
  name: "",
  savePreset: false,
  continueOnPullFailure: false,
  copyIgnored: [],
  ...extra,
});

describe("session queue: create", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.openSession.mockResolvedValue({ ok: true, session: make("new") });
    api.updateWorkspace.mockImplementation((_id, patch) =>
      Promise.resolve({ ...workspace, ...patch }),
    );
    useQueueStore.setState({ jobs: [] });
    useSessionsStore.setState({ sessions: [], selectedId: "a", openTabs: ["a"], mosaic: false });
    useWorkspacesStore.setState({ workspaces: [workspace], activeId: "w1", error: null });
  });

  it("creates in the background without taking the user from the open page", async () => {
    expect(queueCreate(request("feat/x"))).toBe(true);
    expect(pendingCreations(useQueueStore.getState().jobs)).toHaveLength(1);
    await settle();

    expect(api.openSession).toHaveBeenCalledWith({
      workspace,
      repo: "C:/repos/api",
      base: "main",
      branch: "feat/x",
      mode: "new",
      name: "",
      continueOnPullFailure: false,
      copyIgnored: [],
    });
    expect(useSessionsStore.getState().sessions.map((s) => s.id)).toEqual(["new"]);
    expect(useSessionsStore.getState().selectedId).toBe("a");
    expect(useSessionsStore.getState().openTabs).toEqual(["a"]);
    expect(useQueueStore.getState().jobs[0]).toMatchObject({ status: "done", toast: true });
    expect(api.updateWorkspace).not.toHaveBeenCalled();
  });

  it("waits for the save ahead of it, and refuses the same repo and branch twice", async () => {
    let finish: (value: { ok: true }) => void = () => {};
    api.saveSessionFlow.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    queueSave(make("a"), "C:/wt/a", false);
    expect(queueCreate(request("feat/x"))).toBe(true);
    expect(queueCreate(request("feat/x", { repo: "c:/repos/api/" }))).toBe(false);
    expect(statuses()).toEqual(["running", "queued"]);
    expect(api.openSession).not.toHaveBeenCalled();

    finish({ ok: true });
    await settle();
    expect(statuses()).toEqual(["done", "done"]);
  });

  it("saves the presets asked for by two creations in a row", async () => {
    queueCreate(request("feat/x", { savePreset: true }));
    queueCreate(request("feat/y", { repo: "C:/repos/web", savePreset: true }));
    await settle();
    expect(useWorkspacesStore.getState().workspaces[0]?.presets.map((p) => p.name)).toEqual([
      "api",
      "web",
    ]);
  });

  it("asks for the chosen ignored files and keeps the warning about the ones left out", async () => {
    api.openSession.mockResolvedValue({ ok: true, session: make("new"), warning: "no .env" });
    queueCreate(request("feat/x", { copyIgnored: [".env"] }));
    await settle();
    expect(api.openSession.mock.calls[0]?.[0]).toMatchObject({ copyIgnored: [".env"] });
    expect(useQueueStore.getState().jobs[0]).toMatchObject({ status: "done", warning: "no .env" });
  });

  it("keeps why a creation failed, and adds no session", async () => {
    api.openSession.mockResolvedValue({ ok: false, message: "pull failed", pullFailed: true });
    queueCreate(request("feat/x"));
    await settle();
    expect(useQueueStore.getState().jobs[0]).toMatchObject({
      status: "failed",
      message: "pull failed",
      pullFailed: true,
    });
    expect(useSessionsStore.getState().sessions).toEqual([]);
  });

  it("fails the job, and goes on, when the flow throws or the workspace is gone", async () => {
    api.openSession.mockRejectedValueOnce("boom");
    queueCreate(request("feat/x"));
    queueCreate(request("feat/y", { workspaceId: "gone" }));
    await settle();
    expect(statuses()).toEqual(["failed", "failed"]);
    expect(useQueueStore.getState().jobs[0]).toMatchObject({ message: "boom" });
  });
});
