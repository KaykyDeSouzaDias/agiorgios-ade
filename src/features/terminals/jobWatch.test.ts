import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentEvent } from "@/lib/jobs";

const jobs = vi.hoisted(() => ({ onAgentEvent: vi.fn() }));
vi.mock("@/lib/jobs", () => jobs);
const notify = vi.hoisted(() => ({ notify: vi.fn() }));
vi.mock("@/lib/notify", () => notify);
vi.mock("./registry", () => ({ openPane: vi.fn(), closePane: vi.fn() }));

import { useSessionsStore } from "@/features/sessions/sessions.store";
import { LONG_COMMAND_MS } from "./jobStatus";
import { selectOwnersState, selectPaneJob, useJobsStore } from "./jobStatus.store";
import { watchJobs } from "./jobWatch";

const session = (id: string) => ({ id, name: `Session ${id}`, status: "active" }) as never;

describe("watching jobs", () => {
  let stop: () => void;
  let emit: (event: AgentEvent) => void;
  const unlisten = vi.fn();
  const focus = vi.spyOn(document, "hasFocus");
  const state = (owner: string) => selectOwnersState(owner)(useJobsStore.getState());

  beforeEach(() => {
    vi.useFakeTimers();
    notify.notify.mockReset();
    jobs.onAgentEvent.mockImplementation((handler: typeof emit) => {
      emit = handler;
      return Promise.resolve(unlisten);
    });
    focus.mockReturnValue(true);
    useJobsStore.setState({ byPane: {} });
    useSessionsStore.setState({
      sessions: [session("a"), session("b")],
      selectedId: "a",
      mosaic: false,
      openTabs: ["a", "b"],
    });
    stop = watchJobs();
  });

  afterEach(() => {
    stop();
    vi.useRealTimers();
  });

  it("keeps the news of a session the user is not looking at until they open it", () => {
    emit({ pane: "b:claude", kind: "done" });
    expect(state("b")).toBe("done");
    expect(notify.notify).toHaveBeenCalledWith("Agiorgios", "Session b: the work is finished.");
    useSessionsStore.setState({ selectedId: "b" });
    expect(state("b")).toBe("idle");
  });

  it("holds the finished dot until that session is entered, whatever else happens", () => {
    emit({ pane: "b:claude", kind: "done" });
    vi.advanceTimersByTime(60 * 60 * 1000);
    useSessionsStore.setState({ selectedId: null }); // Início or a workspace page
    useSessionsStore.setState({ selectedId: "a" });
    useSessionsStore.setState({ mosaic: true });
    window.dispatchEvent(new Event("focus"));
    expect(state("b")).toBe("done");
  });

  it("says nothing about what is on screen", () => {
    emit({ pane: "a:claude", kind: "done" });
    expect(state("a")).toBe("idle");
    expect(notify.notify).not.toHaveBeenCalled();
  });

  it("notifies when the window is in the background and clears on return", () => {
    focus.mockReturnValue(false);
    emit({ pane: "a:claude", kind: "attention" });
    emit({ pane: "a:claude", kind: "attention" });
    expect(notify.notify).toHaveBeenCalledTimes(1);
    emit({ pane: "a:claude", kind: "failed" });
    expect(notify.notify).toHaveBeenLastCalledWith(
      "Agiorgios",
      "Session a: stopped with an error.",
    );
    focus.mockReturnValue(true);
    window.dispatchEvent(new Event("focus"));
    expect(state("a")).toBe("idle");
  });

  it("shows a command as working once it takes long, then as finished", () => {
    const { commandStart, commandEnd, drop } = useJobsStore.getState();
    commandStart("b:shell", "./slow.ps1");
    expect(state("b")).toBe("idle");
    vi.advanceTimersByTime(LONG_COMMAND_MS);
    expect(state("b")).toBe("working");
    commandEnd("b:shell", 0);
    expect(state("b")).toBe("done");
    drop("b:shell");
    expect(selectPaneJob("b:shell")(useJobsStore.getState()).state).toBe("idle");
  });

  it("keeps the news in the mosaic until that terminal is clicked", () => {
    const card = (paneId: string) => {
      const element = document.createElement("div");
      element.dataset.paneId = paneId;
      element.append(document.createElement("textarea"));
      document.body.append(element);
      return element;
    };
    const [first, second] = [card("a:claude"), card("b:claude")];
    useSessionsStore.setState({ mosaic: true });
    emit({ pane: "b:claude", kind: "done" });
    window.dispatchEvent(new Event("focus"));
    first.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(state("b")).toBe("done");
    second.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(state("b")).toBe("idle");

    // Already typing in a terminal: its own news is seen as it arrives.
    first.querySelector("textarea")?.focus();
    emit({ pane: "a:claude", kind: "done" });
    expect(state("a")).toBe("idle");
    first.remove();
    second.remove();
  });

  it("stops listening when it is torn down", async () => {
    stop();
    await Promise.resolve();
    await Promise.resolve();
    expect(unlisten).toHaveBeenCalled();
  });
});
