import { beforeEach, describe, expect, it, vi } from "vitest";

const xterm = vi.hoisted(() => {
  const instances: {
    write: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
    onData: (cb: (d: string) => void) => void;
    onResize: (cb: (s: { cols: number; rows: number }) => void) => void;
    emitData: (d: string) => void;
    emitResize: (cols: number, rows: number) => void;
    osc: (data: string) => boolean;
  }[] = [];
  const fits = { fit: vi.fn() };
  return { instances, fits };
});

vi.mock("@xterm/xterm", () => ({
  Terminal: class {
    cols = 80;
    rows = 24;
    write = vi.fn();
    dispose = vi.fn();
    loadAddon = vi.fn();
    osc: (data: string) => boolean = () => false;
    parser = {
      registerOscHandler: (_code: number, handler: (data: string) => boolean) => {
        this.osc = handler;
      },
    };
    open = vi.fn();
    private dataCb: (d: string) => void = () => undefined;
    private resizeCb: (s: { cols: number; rows: number }) => void = () => undefined;
    onData = (cb: (d: string) => void) => {
      this.dataCb = cb;
    };
    onResize = (cb: (s: { cols: number; rows: number }) => void) => {
      this.resizeCb = cb;
    };
    emitData = (d: string) => this.dataCb(d);
    emitResize = (cols: number, rows: number) => this.resizeCb({ cols, rows });
    constructor() {
      xterm.instances.push(this);
    }
  },
}));
vi.mock("@xterm/addon-fit", () => ({
  FitAddon: class {
    fit = xterm.fits.fit;
  },
}));

const pty = vi.hoisted(() => ({
  spawnPty: vi.fn(),
  onPtyData: vi.fn(),
  writePty: vi.fn(),
  resizePty: vi.fn(),
  killPty: vi.fn(),
}));
vi.mock("@/lib/pty", () => pty);

class FakeObserver {
  static last: FakeObserver | null = null;
  disconnect = vi.fn();
  observe = vi.fn();
  callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
    FakeObserver.last = this;
  }
}
vi.stubGlobal("ResizeObserver", FakeObserver);

import {
  attachPane,
  claudeTyping,
  claudeTypedAt,
  closePane,
  findConversations,
  openPane,
} from "./registry";
import { useJobsStore } from "./jobStatus.store";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const sized = (el: HTMLElement) => {
  Object.defineProperty(el, "clientWidth", { value: 400 });
  Object.defineProperty(el, "clientHeight", { value: 300 });
};

describe("terminal registry", () => {
  let unlisten: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    xterm.instances.length = 0;
    xterm.fits.fit.mockReset();
    Object.values(pty).forEach((m) => m.mockReset());
    unlisten = vi.fn();
    pty.spawnPty.mockResolvedValue("pty-1");
    pty.onPtyData.mockResolvedValue(unlisten);
    pty.writePty.mockResolvedValue(undefined);
    pty.killPty.mockResolvedValue(undefined);
  });

  it("starts a PTY in the cwd, wires input and resize, and types the startup command", async () => {
    openPane({ id: "t1", cwd: "C:/wt", startup: "claude --resume x" });
    await flush();

    expect(pty.spawnPty).toHaveBeenCalledWith({ cwd: "C:/wt", pane: "t1", cols: 80, rows: 24 });
    expect(pty.writePty).toHaveBeenCalledWith("pty-1", "claude --resume x\r");
    const term = xterm.instances[0];
    term?.emitData("ls\r");
    term?.emitResize(100, 30);
    expect(pty.writePty).toHaveBeenCalledWith("pty-1", "ls\r");
    expect(pty.resizePty).toHaveBeenCalledWith("pty-1", 100, 30);
    const output = pty.onPtyData.mock.calls[0]?.[1] as (d: string) => void;
    output("hello");
    expect(term?.write).toHaveBeenCalledWith("hello");
    void closePane("t1");
  });

  it("notes the moment the user types claude by hand in a terminal", async () => {
    openPane({ id: "t8", cwd: "C:/wt" });
    await flush();
    const term = xterm.instances[0];
    expect(claudeTypedAt("t8")).toBeUndefined();
    term?.emitData("ls\r");
    expect(claudeTypedAt("t8")).toBeUndefined();
    term?.emitData("claude\r");
    const first = claudeTypedAt("t8");
    expect(first).toBeTypeOf("number");
    term?.emitData("claude\r");
    expect(claudeTypedAt("t8")).toBe(first);
    void closePane("t8");
  });

  it("sizes the PTY to the terminal when it was fitted while the PTY was still starting", async () => {
    let resolve: (id: string) => void = () => undefined;
    pty.spawnPty.mockReturnValue(new Promise<string>((r) => (resolve = r)));
    openPane({ id: "t7", cwd: "C:/wt" });
    const term = xterm.instances[0] as unknown as { cols: number; rows: number };
    term.cols = 120;
    term.rows = 40;
    resolve("pty-7");
    await flush();
    expect(pty.spawnPty).toHaveBeenCalledWith({ cwd: "C:/wt", pane: "t7", cols: 80, rows: 24 });
    expect(pty.resizePty).toHaveBeenCalledWith("pty-7", 120, 40);
    void closePane("t7");
  });

  it("starts nothing twice for the same id and types no startup when there is none", async () => {
    openPane({ id: "t2", cwd: "C:/wt" });
    openPane({ id: "t2", cwd: "C:/wt" });
    await flush();
    expect(xterm.instances).toHaveLength(1);
    expect(pty.spawnPty).toHaveBeenCalledTimes(1);
    expect(pty.writePty).not.toHaveBeenCalled();
    void closePane("t2");
  });

  it("keeps the terminal alive across pages: detaching does not kill it", async () => {
    openPane({ id: "t3", cwd: "C:/wt" });
    await flush();
    const first = document.createElement("div");
    sized(first);
    const detach = attachPane("t3", first);
    expect(first.children).toHaveLength(1);
    expect(xterm.fits.fit).toHaveBeenCalled();

    detach();
    expect(first.children).toHaveLength(0);
    expect(FakeObserver.last?.disconnect).toHaveBeenCalled();
    expect(pty.killPty).not.toHaveBeenCalled();

    const second = document.createElement("div");
    attachPane("t3", second);
    expect(second.children).toHaveLength(1);
    expect(xterm.fits.fit).toHaveBeenCalledTimes(1); // the 0x0 host is not fitted
    void closePane("t3");
  });

  it("refits when the host is resized, and ignores an unknown pane", async () => {
    openPane({ id: "t4", cwd: "C:/wt" });
    await flush();
    const host = document.createElement("div");
    sized(host);
    attachPane("t4", host);
    FakeObserver.last?.callback();
    expect(xterm.fits.fit).toHaveBeenCalledTimes(2);
    const detachUnknown = attachPane("nope", host);
    detachUnknown();
    expect(host.children).toHaveLength(1);
    void closePane("t4");
  });

  it("closing kills the PTY and disposes the terminal; closing twice is harmless", async () => {
    openPane({ id: "t5", cwd: "C:/wt" });
    await flush();
    void closePane("t5");
    void closePane("t5");
    expect(unlisten).toHaveBeenCalledTimes(1);
    expect(pty.killPty).toHaveBeenCalledWith("pty-1");
    expect(xterm.instances[0]?.dispose).toHaveBeenCalled();
  });

  it("closing settles only after the PTY is killed, even one still starting", async () => {
    let finishKill: () => void = () => undefined;
    pty.killPty.mockReturnValue(new Promise<void>((r) => (finishKill = r)));
    let resolve: (id: string) => void = () => undefined;
    pty.spawnPty.mockReturnValue(new Promise<string>((r) => (resolve = r)));
    openPane({ id: "t8", cwd: "C:/wt" });
    let closed = false;
    const closing = closePane("t8").then(() => (closed = true));
    resolve("late-8");
    await flush();
    expect(closed).toBe(false);
    finishKill();
    await closing;
    expect(pty.killPty).toHaveBeenCalledWith("late-8");
  });

  it("kills a PTY that finishes starting after the pane was closed", async () => {
    let resolve: (id: string) => void = () => undefined;
    pty.spawnPty.mockReturnValue(new Promise<string>((r) => (resolve = r)));
    openPane({ id: "t6", cwd: "C:/wt" });
    void closePane("t6");
    resolve("late");
    await flush();
    expect(pty.killPty).toHaveBeenCalledWith("late");
    expect(pty.onPtyData).not.toHaveBeenCalled();
  });
});

describe("findConversations", () => {
  it("finds the ids Claude Code prints or is started with", () => {
    const id = "9efa0b12-0000-4000-8000-00000000000a";
    expect(findConversations(`claude --resume ${id}\r\n`)).toEqual([id]);
    expect(findConversations(`claude --session-id ${id.toUpperCase()}`)).toEqual([id]);
    expect(findConversations("claude --resume nothing")).toEqual([]);
  });
});

describe("claudeTyping", () => {
  const type = (...chunks: string[]) => {
    const feed = claudeTyping();
    return chunks.map(feed);
  };

  it("fires when a line that starts claude is submitted, typed in pieces or with flags", () => {
    expect(type("c", "laude", "\r")).toEqual([false, false, true]);
    expect(type("claude --model opus\r")).toEqual([true]);
    expect(type("  claude\r")).toEqual([true]);
  });

  it("ignores other commands, words that only begin like it and an edited line", () => {
    expect(type("claudette\r")).toEqual([false]);
    expect(type("echo claude\r")).toEqual([false]);
    expect(type("clauX\x7fde\r")).toEqual([true]);
    expect(type("clau\x7f\x7f\r")).toEqual([false]);
  });
});

describe("job reports from the shell", () => {
  beforeEach(() => {
    pty.spawnPty.mockResolvedValue("pty-9");
    pty.onPtyData.mockResolvedValue(vi.fn());
    pty.killPty.mockResolvedValue(undefined);
    useJobsStore.setState({ byPane: {} });
  });

  it("follows the commands PowerShell announces and forgets them with the pane", async () => {
    openPane({ id: "s9:shell", cwd: "/w" });
    const term = xterm.instances.at(-1); // the terminal just created
    term?.osc("start;pnpm%20dev");
    expect(useJobsStore.getState().byPane["s9:shell"]?.command).toMatchObject({ endless: true });
    term?.osc("done;0");
    expect(useJobsStore.getState().byPane["s9:shell"]?.command).toBeNull();
    term?.osc("start;cut%2");
    expect(useJobsStore.getState().byPane["s9:shell"]?.command).not.toBeNull();
    await closePane("s9:shell");
    expect(useJobsStore.getState().byPane["s9:shell"]).toBeUndefined();
  });
});
