import { beforeEach, describe, expect, it, vi } from "vitest";
import { useJobsStore } from "@/features/terminals/jobStatus.store";
import type { ActivityEvent } from "@/lib/insights";
import { summarize } from "./activitySummary";
import { formatDuration } from "./duration";
import { watchActivity } from "./watchActivity";

const api = vi.hoisted(() => ({ recordActivity: vi.fn() }));
vi.mock("@/lib/insights", () => ({ recordActivity: api.recordActivity }));

const now = new Date(2026, 11, 24, 18, 0);
/** A time today (24) or on an earlier day of the month. */
const at = (hour: number, minute = 0, day = 24) => new Date(2026, 11, day, hour, minute).getTime();
const MINUTE = 60_000;
const ids = new Set(["a", "b"]);

const event = (time: number, pane: string, phase: ActivityEvent["phase"]): ActivityEvent => ({
  at: time,
  pane,
  phase,
});

describe("summarize", () => {
  it("adds up the work and the waits of the sessions and finds the busiest moment", () => {
    const summary = summarize(
      [
        event(at(10), "a:claude", "working"),
        event(at(10, 10), "b:claude", "working"),
        event(at(10, 15), "b:shell", "shell"),
        event(at(10, 20), "a:claude", "waiting"),
        event(at(10, 26), "a:claude", "working"),
        event(at(10, 30), "a:claude", "idle"),
        event(at(10, 40), "b:claude", "idle"),
        event(at(10, 40), "b:shell", "idle"),
        event(at(11), "other:claude", "working"),
      ],
      ids,
      now,
    );

    expect(summary.agentMs).toBe(54 * MINUTE);
    expect(summary.perSessionMs).toBe(27 * MINUTE);
    expect(summary.waitingMs).toBe(6 * MINUTE);
    expect(summary.answerMs).toBe(6 * MINUTE);
    expect(summary.peak).toBe(2);
    expect(summary.days[6]).toEqual({ claude: 2, shell: 1 });
    expect(summary.days[0]).toEqual({ claude: 0, shell: 0 });
  });

  it("ends what was open when the app closed, by the stop or by the last event before a start", () => {
    const summary = summarize(
      [
        event(at(9, 0, 23), "a:claude", "working"),
        event(at(9, 30, 23), "", "stop"),
        event(at(14, 0, 23), "", "start"),
        event(at(14, 0, 23), "a:claude", "waiting"),
        event(at(14, 5, 23), "b:claude", "working"),
        // The app was killed here; it opened again the next day.
        event(at(8), "", "start"),
        event(at(17, 50), "b:claude", "working"),
      ],
      ids,
      now,
    );

    // 30m of "a" yesterday and the 10m of "b" still running now.
    expect(summary.agentMs).toBe(40 * MINUTE);
    expect(summary.waitingMs).toBe(5 * MINUTE);
    expect(summary.answerMs).toBe(0);
    expect(summary.days[5]).toEqual({ claude: 2, shell: 0 });
  });

  it("counts only the part inside the last seven days", () => {
    const summary = summarize(
      [
        event(at(23, 0, 17), "a:claude", "working"),
        event(at(1, 0, 18), "a:claude", "idle"),
        event(at(1, 0, 10), "b:claude", "working"),
        event(at(2, 0, 10), "b:claude", "idle"),
      ],
      ids,
      now,
    );

    expect(summary.agentMs).toBe(60 * MINUTE);
    expect(summary.days[0]).toEqual({ claude: 1, shell: 0 });
  });

  it("is all zeros with nothing recorded", () => {
    const { agentMs, perSessionMs, answerMs, peak } = summarize([], ids, now);
    expect([agentMs, perSessionMs, answerMs, peak]).toEqual([0, 0, 0, 0]);
  });
});

describe("formatDuration", () => {
  it("shows hours and minutes", () => {
    expect([0, 20_000, 12 * MINUTE, 192 * MINUTE].map(formatDuration)).toEqual([
      "0m",
      "< 1m",
      "12m",
      "3h 12m",
    ]);
  });
});

describe("watchActivity", () => {
  beforeEach(() => {
    useJobsStore.setState({ byPane: {} });
    api.recordActivity.mockReset().mockResolvedValue(null);
  });

  it("records each change of phase, and a closed terminal as idle", () => {
    const stop = watchActivity();
    const { agentEvent, drop } = useJobsStore.getState();

    agentEvent({ pane: "a:claude", kind: "working" });
    agentEvent({ pane: "a:claude", kind: "working" });
    agentEvent({ pane: "a:claude", kind: "attention" });
    drop("a:claude");
    stop();
    agentEvent({ pane: "a:claude", kind: "working" });

    expect(api.recordActivity.mock.calls).toEqual([
      ["a:claude", "working"],
      ["a:claude", "waiting"],
      ["a:claude", "idle"],
    ]);
  });
});
