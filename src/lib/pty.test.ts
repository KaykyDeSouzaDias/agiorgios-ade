import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.hoisted(() => vi.fn());
const listen = vi.hoisted(() => vi.fn());

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/api/event", () => ({ listen }));

type Emit = (event: { payload: { id: string; data: string } }) => void;

/** The module keeps one shared event listener, so each test loads a fresh copy. */
async function loadPty() {
  vi.resetModules();
  return import("./pty");
}

function captureEmit(): { emit: Emit } {
  const holder = { emit: (() => undefined) as Emit };
  listen.mockImplementation((_name: string, handler: Emit) => {
    holder.emit = handler;
    return Promise.resolve(() => undefined);
  });
  return holder;
}

describe("pty wrappers", () => {
  beforeEach(() => {
    invoke.mockReset();
    listen.mockReset();
  });

  it("spawns a terminal and returns its id", async () => {
    const { spawnPty } = await loadPty();
    captureEmit();
    invoke.mockResolvedValue("pty-1");
    await expect(spawnPty({ cwd: "C:\\repo", cols: 80, rows: 24 })).resolves.toBe("pty-1");
    expect(invoke).toHaveBeenCalledWith("pty_spawn", { cwd: "C:\\repo", cols: 80, rows: 24 });
  });

  it("forwards write, resize and kill to the matching commands", async () => {
    const { killPty, resizePty, writePty } = await loadPty();
    invoke.mockResolvedValue(undefined);
    await writePty("pty-1", "ls\r");
    await resizePty("pty-1", 100, 30);
    await killPty("pty-1");
    expect(invoke).toHaveBeenNthCalledWith(1, "pty_write", { id: "pty-1", data: "ls\r" });
    expect(invoke).toHaveBeenNthCalledWith(2, "pty_resize", { id: "pty-1", cols: 100, rows: 30 });
    expect(invoke).toHaveBeenNthCalledWith(3, "pty_kill", { id: "pty-1" });
  });

  it("delivers output only for the subscribed terminal", async () => {
    const { onPtyData } = await loadPty();
    const hub = captureEmit();
    const received: string[] = [];
    await onPtyData("pty-1", (data) => received.push(data));

    hub.emit({ payload: { id: "pty-1", data: "mine" } });
    hub.emit({ payload: { id: "pty-2", data: "someone else" } });

    expect(received).toEqual(["mine"]);
  });

  it("keeps output that arrives before the terminal subscribes (ConPTY sends ESC[6n at spawn)", async () => {
    const { onPtyData, spawnPty } = await loadPty();
    const hub = captureEmit();
    invoke.mockImplementation(() => {
      // the Rust reader thread emits while spawn is still returning to the frontend
      hub.emit({ payload: { id: "pty-1", data: "[6n" } });
      return Promise.resolve("pty-1");
    });
    const id = await spawnPty({ cols: 80, rows: 24 });

    const received: string[] = [];
    await onPtyData(id, (data) => received.push(data));

    expect(received).toEqual(["[6n"]);
  });

  it("uses a single event listener however many terminals subscribe", async () => {
    const { onPtyData } = await loadPty();
    captureEmit();
    await Promise.all([onPtyData("a", () => undefined), onPtyData("b", () => undefined)]);
    expect(listen).toHaveBeenCalledTimes(1);
  });

  it("stops delivering after unsubscribe and after the terminal is killed", async () => {
    const { killPty, onPtyData } = await loadPty();
    const hub = captureEmit();
    invoke.mockResolvedValue(undefined);
    const received: string[] = [];
    const off = await onPtyData("pty-1", (data) => received.push(data));
    off();
    hub.emit({ payload: { id: "pty-1", data: "late" } });
    await killPty("pty-1");
    hub.emit({ payload: { id: "pty-1", data: "later" } });
    expect(received).toEqual([]);
  });
});
