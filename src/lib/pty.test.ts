import { beforeEach, describe, expect, it, vi } from "vitest";
import { killPty, onPtyData, resizePty, spawnPty, writePty } from "./pty";

const invoke = vi.hoisted(() => vi.fn());
const listen = vi.hoisted(() => vi.fn());

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/api/event", () => ({ listen }));

describe("pty wrappers", () => {
  beforeEach(() => {
    invoke.mockReset();
    listen.mockReset();
  });

  it("spawns a terminal and returns its id", async () => {
    invoke.mockResolvedValue("pty-1");
    await expect(spawnPty({ cwd: "C:\\repo", cols: 80, rows: 24 })).resolves.toBe("pty-1");
    expect(invoke).toHaveBeenCalledWith("pty_spawn", { cwd: "C:\\repo", cols: 80, rows: 24 });
  });

  it("forwards write, resize and kill to the matching commands", async () => {
    invoke.mockResolvedValue(undefined);
    await writePty("pty-1", "ls\r");
    await resizePty("pty-1", 100, 30);
    await killPty("pty-1");
    expect(invoke).toHaveBeenNthCalledWith(1, "pty_write", { id: "pty-1", data: "ls\r" });
    expect(invoke).toHaveBeenNthCalledWith(2, "pty_resize", { id: "pty-1", cols: 100, rows: 30 });
    expect(invoke).toHaveBeenNthCalledWith(3, "pty_kill", { id: "pty-1" });
  });

  it("delivers output only for the subscribed terminal", async () => {
    let emit: (event: { payload: { id: string; data: string } }) => void = () => undefined;
    listen.mockImplementation((_name: string, handler: typeof emit) => {
      emit = handler;
      return Promise.resolve(() => undefined);
    });
    const received: string[] = [];
    await onPtyData("pty-1", (data) => received.push(data));

    emit({ payload: { id: "pty-1", data: "mine" } });
    emit({ payload: { id: "pty-2", data: "someone else" } });

    expect(received).toEqual(["mine"]);
  });
});
