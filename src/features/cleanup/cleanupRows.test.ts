import { setLocale } from "@/lib/i18n";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionHealth } from "@/lib/funnel";
import type { Session } from "@/lib/store";

const api = vi.hoisted(() => ({
  worktreePath: vi.fn(),
  sessionHealth: vi.fn(),
  sessionIgnoredFiles: vi.fn(),
  diffChangedFiles: vi.fn(),
}));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  worktreePath: api.worktreePath,
}));
vi.mock("@/lib/funnel", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/funnel")),
  sessionHealth: api.sessionHealth,
  sessionIgnoredFiles: api.sessionIgnoredFiles,
}));
vi.mock("@/lib/diff", () => ({ diffChangedFiles: api.diffChangedFiles }));

import {
  bytesToFree,
  formatSize,
  loadCleanupRows,
  suggested,
  type CleanupRow,
} from "./cleanupRows";

const session = (id: string, status: Session["status"] = "active"): Session => ({
  id,
  workspaceId: "w1",
  name: id,
  repo: "C:/api",
  branch: `feat/${id}`,
  baseBranch: "main",
  subdir: "",
  status,
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
});

const health = (more: Partial<SessionHealth> = {}): SessionHealth => ({
  worktreeExists: true,
  hasRemote: true,
  sizeBytes: 540 * 1_048_576,
  dirty: false,
  unpushedCommits: 0,
  pushed: true,
  daysIdle: 6,
  ...more,
});

const row = (more: Partial<SessionHealth> = {}): CleanupRow => ({
  session: session("a"),
  worktree: "C:/wt",
  health: health(more),
  changed: 0,
  ignored: [],
});

describe("suggested", () => {
  it("picks clean, pushed folders idle for three days or more", () => {
    expect(suggested(row())).toBe(true);
    expect(suggested(row({ daysIdle: 3 }))).toBe(true);
  });

  it("leaves out dirty, unpushed and recently used folders", () => {
    expect(suggested(row({ dirty: true }))).toBe(false);
    expect(suggested(row({ pushed: false }))).toBe(false);
    expect(suggested(row({ daysIdle: 2 }))).toBe(false);
  });
});

describe("sizes", () => {
  it("formats MB, GB and tiny folders, and sums what would be freed", () => {
    expect(formatSize(540 * 1_048_576)).toBe("540 MB");
    expect(formatSize(1.5 * 1024 * 1_048_576)).toBe("1.5 GB");
    expect(formatSize(1000)).toBe("< 1 MB");
    expect(bytesToFree([row(), row({ sizeBytes: 380 * 1_048_576 })])).toBe(920 * 1_048_576);
  });

  it("uses the decimal mark of the active language", () => {
    setLocale("pt-BR");
    try {
      expect(formatSize(1.5 * 1024 * 1_048_576)).toBe("1,5 GB");
    } finally {
      setLocale("en");
    }
  });
});

describe("loadCleanupRows", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.worktreePath.mockImplementation((id: string) => Promise.resolve(`C:/wt/${id}`));
    api.sessionHealth.mockResolvedValue(health());
    api.sessionIgnoredFiles.mockResolvedValue([".env"]);
    api.diffChangedFiles.mockResolvedValue([{ path: "a" }, { path: "b" }, { path: "c" }]);
  });

  it("reads health, ignored files and the change count of each active session", async () => {
    api.sessionHealth
      .mockResolvedValueOnce(health())
      .mockResolvedValueOnce(health({ dirty: true }));
    const rows = await loadCleanupRows([session("a"), session("b"), session("c", "saved")]);

    expect(rows.map((r) => [r.session.id, r.changed, r.ignored])).toEqual([
      ["a", 0, [".env"]],
      ["b", 3, [".env"]],
    ]);
    expect(api.sessionHealth.mock.calls[0]?.[0]).toMatchObject({
      repo: "C:/api",
      worktree: "C:/wt/a",
      branch: "feat/a",
    });
    expect(api.diffChangedFiles).toHaveBeenCalledTimes(1);
  });

  it("leaves out folders that are gone or that git cannot read", async () => {
    api.sessionHealth
      .mockResolvedValueOnce(health({ worktreeExists: false }))
      .mockRejectedValueOnce({ kind: "git", message: "x" })
      .mockResolvedValueOnce(health());
    const rows = await loadCleanupRows([session("a"), session("b"), session("c")]);
    expect(rows.map((r) => r.session.id)).toEqual(["c"]);
  });
});
