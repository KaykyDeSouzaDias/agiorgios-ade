import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useModalStore } from "@/features/shell/modal.store";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { WorkspaceHome } from "@/features/workspaces/WorkspaceHome";
import type * as CleanupRows from "@/features/cleanup/cleanupRows";
import type { Session, Workspace } from "@/lib/store";
import { activityStart, finishedRecently } from "./period";
import { byModel, bySession, formatTokens } from "./tokenTotals";

const api = vi.hoisted(() => ({
  workspaceInsights: vi.fn(),
  activityEvents: vi.fn(),
  loadCleanupRows: vi.fn(),
}));
vi.mock("@/lib/insights", () => ({
  workspaceInsights: api.workspaceInsights,
  activityEvents: api.activityEvents,
}));
vi.mock("@/features/cleanup/cleanupRows", async (original) => ({
  ...(await original<typeof CleanupRows>()),
  loadCleanupRows: api.loadCleanupRows,
}));

const DAY = 86_400_000;

const workspace: Workspace = { id: "w1", name: "Work", slug: "work", rule: "free", presets: [] };

const session = (id: string, patch: Partial<Session> = {}): Session => ({
  id,
  workspaceId: "w1",
  name: `task ${id}`,
  repo: "C:\\repos\\api",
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
  ...patch,
});

const tokens = (input: number) => ({ input, output: 2, cacheRead: 3, cacheWrite: 4 });

const usage = [
  { sessionId: "a", models: [{ model: "claude-small", ...tokens(10) }] },
  {
    sessionId: "b",
    models: [
      { model: "claude-small", ...tokens(1) },
      { model: "claude-big", ...tokens(5000) },
    ],
  },
];

describe("period", () => {
  it("opens the activity period at local midnight six days back", () => {
    expect(activityStart(new Date(2026, 11, 24, 15, 30))).toBe(new Date(2026, 11, 18).getTime());
  });

  it("counts the sessions saved in the last 30 days, by the update time when there is no save time", () => {
    const now = 100 * DAY;
    const sessions = [
      session("recent", { status: "saved", savedAt: now - DAY, updatedAt: 1 }),
      session("old", { status: "saved", savedAt: now - 31 * DAY, updatedAt: now }),
      session("legacy", { status: "saved", updatedAt: now - DAY }),
      session("open", { updatedAt: now }),
    ];
    expect(finishedRecently(sessions, now)).toBe(2);
  });
});

describe("token totals", () => {
  it("sums by session and by model, the biggest first", () => {
    expect(bySession(usage).map((r) => [r.key, r.tokens.input])).toEqual([
      ["b", 5001],
      ["a", 10],
    ]);
    expect(byModel(usage).map((r) => [r.key, r.tokens.input, r.tokens.output])).toEqual([
      ["claude-big", 5000, 2],
      ["claude-small", 11, 4],
    ]);
    expect(formatTokens(3_400_000)).toBe("3.4M");
  });
});

describe("workspace page numbers", () => {
  const row = (sizeMb: number, dirty: boolean) => ({
    health: { sizeBytes: sizeMb * 1_048_576, dirty, pushed: true, daysIdle: 9 },
  });

  beforeEach(() => {
    useModalStore.setState({ modal: null });
    useSessionsStore.setState({
      sessions: [session("a"), session("b"), session("c", { workspaceId: "other" })],
      selectedId: null,
    });
    api.workspaceInsights.mockReset().mockResolvedValue({ commits: 12, usage });
    const at = Date.now() - 2 * 60_000;
    api.activityEvents.mockReset().mockResolvedValue([
      { at, pane: "a:claude", phase: "working" },
      { at: at + 60_000, pane: "a:claude", phase: "idle" },
    ]);
    api.loadCleanupRows.mockReset().mockResolvedValue([row(300, false), row(200, true)]);
  });

  it("shows commits, disk, what can be freed and the tokens of each session and model", async () => {
    render(<WorkspaceHome workspace={workspace} />);

    expect(await screen.findByText("Local commits this week: 12")).toBeInTheDocument();
    expect(await screen.findByText("500 MB")).toBeInTheDocument();
    expect(screen.getByText("300 MB can be freed")).toBeInTheDocument();
    expect(await screen.findByText("Peak of parallel sessions: 1")).toBeInTheDocument();
    expect(screen.getByText("Claude Code · 1m per session")).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "task b" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "claude-big" })).toBeInTheDocument();
    expect(api.loadCleanupRows.mock.calls[0]?.[0]).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Review folders" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "cleanup" });
  });

  it("says when there was no usage and keeps the dashes when the numbers cannot be read", async () => {
    api.workspaceInsights.mockResolvedValue({ commits: 0, usage: [] });
    api.loadCleanupRows.mockRejectedValue(new Error("git"));
    api.activityEvents.mockRejectedValue(new Error("log"));
    render(<WorkspaceHome workspace={workspace} />);

    expect(await screen.findByText("No Claude Code usage in the last 7 days.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Review folders" })).toBeNull();
    // Disk, time in agents and waiting for you.
    expect(screen.getAllByText("—")).toHaveLength(3);
  });
});
