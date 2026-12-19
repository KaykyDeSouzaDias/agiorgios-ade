import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const api = vi.hoisted(() => ({ saveSessionFlow: vi.fn() }));
vi.mock("./lifecycle", () => ({ saveSessionFlow: api.saveSessionFlow }));

import { queueSave } from "./saveQueue";
import { lockedSessionIds, unreadCount, useSaveQueueStore } from "./saveQueue.store";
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

const statuses = () => useSaveQueueStore.getState().jobs.map((j) => j.status);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("save queue", () => {
  beforeEach(() => {
    api.saveSessionFlow.mockReset();
    useSaveQueueStore.setState({ jobs: [] });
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
    expect(statuses()).toEqual(["saving"]);
    expect(lockedSessionIds(useSaveQueueStore.getState().jobs).has("a")).toBe(true);
    expect(api.saveSessionFlow).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a" }),
      "C:/wt/a",
      true,
    );

    finish({ ok: true });
    await settle();
    const [job] = useSaveQueueStore.getState().jobs;
    expect(job).toMatchObject({ status: "done", toast: true, seen: false });
    expect(lockedSessionIds(useSaveQueueStore.getState().jobs).size).toBe(0);
  });

  it("saves one at a time, in the order they were queued", async () => {
    const releases: Array<(value: { ok: true }) => void> = [];
    api.saveSessionFlow.mockImplementation(() => new Promise((resolve) => releases.push(resolve)));

    queueSave(make("a"), "C:/wt/a", false);
    queueSave(make("b"), "C:/wt/b", false);
    expect(statuses()).toEqual(["saving", "queued"]);
    expect(api.saveSessionFlow).toHaveBeenCalledTimes(1);

    releases[0]?.({ ok: true });
    await settle();
    expect(statuses()).toEqual(["done", "saving"]);
    releases[1]?.({ ok: true });
    await settle();
    expect(statuses()).toEqual(["done", "done"]);
  });

  it("ignores a session that is already waiting or saving", async () => {
    let finish: (value: { ok: true }) => void = () => {};
    api.saveSessionFlow.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    expect(queueSave(make("a"), "C:/wt/a", false)).toBe(true);
    expect(queueSave(make("a"), "C:/wt/a", false)).toBe(false);
    expect(useSaveQueueStore.getState().jobs).toHaveLength(1);
    // The runner is shared by the whole app: let it finish so the next test starts idle.
    finish({ ok: true });
    await settle();
  });

  it("keeps the reason and the leftovers of a failed save and unlocks the session", async () => {
    api.saveSessionFlow.mockResolvedValue({ ok: false, message: "locked", leftovers: ["x.dmp"] });
    queueSave(make("a"), "C:/wt/a", false);
    await settle();
    const [job] = useSaveQueueStore.getState().jobs;
    expect(job).toMatchObject({ status: "failed", message: "locked", leftovers: ["x.dmp"] });
    expect(lockedSessionIds(useSaveQueueStore.getState().jobs).size).toBe(0);
  });

  it("counts what is running or unseen, and clears what finished", async () => {
    api.saveSessionFlow.mockResolvedValue({ ok: true });
    queueSave(make("a"), "C:/wt/a", false);
    await settle();
    expect(unreadCount(useSaveQueueStore.getState().jobs)).toBe(1);

    useSaveQueueStore.getState().markSeen();
    expect(unreadCount(useSaveQueueStore.getState().jobs)).toBe(0);

    useSaveQueueStore.getState().clearFinished();
    expect(useSaveQueueStore.getState().jobs).toEqual([]);
  });

  it("allows saving again a session whose earlier save finished", async () => {
    api.saveSessionFlow.mockResolvedValue({ ok: true });
    queueSave(make("a"), "C:/wt/a", false);
    await settle();
    expect(queueSave(make("a"), "C:/wt/a", false)).toBe(true);
    await settle();
    expect(useSaveQueueStore.getState().jobs).toHaveLength(1);
  });
});
