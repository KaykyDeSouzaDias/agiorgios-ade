import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";
import type { CleanupRow } from "./cleanupRows";

const api = vi.hoisted(() => ({ saveSessionFlow: vi.fn() }));
const rowsApi = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock("@/features/sessions/lifecycle", () => ({ saveSessionFlow: api.saveSessionFlow }));
vi.mock("./cleanupRows", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("./cleanupRows")),
  loadCleanupRows: () => Promise.resolve(rowsApi.rows),
}));

import { useSessionsStore } from "@/features/sessions/sessions.store";
import { CleanupModal } from "./CleanupModal";
import { saveSelected } from "./saveSelected";

const session = (id: string, name: string): Session => ({
  id,
  workspaceId: "w1",
  name,
  repo: "C:/api",
  branch: `feat/${id}`,
  baseBranch: "main",
  status: "active",
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
});

const row = (
  id: string,
  name: string,
  more: {
    dirty?: boolean;
    pushed?: boolean;
    daysIdle?: number;
    mb?: number;
    changed?: number;
    ignored?: string[];
  } = {},
): CleanupRow => ({
  session: session(id, name),
  worktree: `C:/wt/${id}`,
  health: {
    worktreeExists: true,
    hasRemote: true,
    sizeBytes: (more.mb ?? 100) * 1_048_576,
    dirty: more.dirty ?? false,
    unpushedCommits: 0,
    pushed: more.pushed ?? true,
    daysIdle: more.daysIdle ?? 6,
  },
  changed: more.changed ?? 0,
  ignored: more.ignored ?? [],
});

function open() {
  useSessionsStore.setState({ sessions: (rowsApi.rows as CleanupRow[]).map((r) => r.session) });
  return render(<CleanupModal onClose={vi.fn()} />);
}

describe("CleanupModal", () => {
  beforeEach(() => {
    api.saveSessionFlow.mockReset().mockResolvedValue({ ok: true });
    rowsApi.rows = [
      row("a", "Migração SQLite", { mb: 540, daysIdle: 6 }),
      row("b", "Parser Logs", { mb: 380, daysIdle: 3 }),
      row("c", "API Auth JWT", { mb: 412, dirty: true, pushed: false, daysIdle: 0, changed: 3 }),
    ];
  });

  it("pre-selects the clean, pushed, idle folders and sums what they free", async () => {
    open();
    expect(await screen.findByText("2 selected · 920 MB to free")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Select Migração SQLite" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Select Parser Logs" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Select API Auth JWT" })).not.toBeChecked();
    expect(screen.getByText("3 changes: becomes a WIP commit")).toBeInTheDocument();
    expect(screen.getByText("not pushed")).toBeInTheDocument();
    expect(screen.getByText("today")).toBeInTheDocument();
    expect(screen.getByText("6 days")).toBeInTheDocument();
  });

  it("changes the total as the selection changes, and selects all", async () => {
    open();
    await screen.findByText("2 selected · 920 MB to free");
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Parser Logs" }));
    expect(screen.getByText("1 selected · 540 MB to free")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all" }));
    expect(screen.getByText("3 selected · 1,3 GB to free")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all" }));
    expect(screen.getByRole("button", { name: "Save selected" })).toBeDisabled();
  });

  it("saves the selected sessions one by one and drops the ones that were saved", async () => {
    open();
    await screen.findByText("2 selected · 920 MB to free");
    fireEvent.click(screen.getByRole("button", { name: "Save selected" }));

    await waitFor(() => expect(api.saveSessionFlow).toHaveBeenCalledTimes(2));
    expect(api.saveSessionFlow.mock.calls.map((c) => (c[0] as Session).id)).toEqual(["a", "b"]);
    expect(api.saveSessionFlow.mock.calls[0]?.slice(1)).toEqual(["C:/wt/a", false]);
    expect(await screen.findByText("0 selected · < 1 MB to free")).toBeInTheDocument();
  });

  it("keeps a row that failed to save and says why", async () => {
    api.saveSessionFlow
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: false, message: "pasta em uso" });
    open();
    await screen.findByText("2 selected · 920 MB to free");
    fireEvent.click(screen.getByRole("button", { name: "Save selected" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("pasta em uso");
    expect(within(alert.closest("tr") as HTMLElement).getByText("Parser Logs")).toBeInTheDocument();
  });

  it("asks to accept the loss of ignored files before saving folders that have them", async () => {
    rowsApi.rows = [row("a", "Com env", { ignored: [".env", "node_modules/"] })];
    open();
    await screen.findByText(/1 selected/);
    expect(screen.getByText("2 item(s) ignored by git")).toBeInTheDocument();
    const save = screen.getByRole("button", { name: "Save selected" });
    expect(save).toBeDisabled();
    fireEvent.click(
      screen.getByRole("checkbox", { name: /I accept deleting the git-ignored items/ }),
    );
    fireEvent.click(save);
    await waitFor(() => expect(api.saveSessionFlow).toHaveBeenCalled());
    expect(api.saveSessionFlow.mock.calls[0]?.[2]).toBe(true);
  });

  it("says when no active session has a folder", async () => {
    rowsApi.rows = [];
    open();
    expect(
      await screen.findByText("No active session with a folder to clean."),
    ).toBeInTheDocument();
  });
});

describe("saveSelected", () => {
  it("reports each outcome in order", async () => {
    api.saveSessionFlow
      .mockReset()
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: false, message: "x" });
    const seen: [string, boolean][] = [];
    await saveSelected([row("a", "A"), row("b", "B")], false, (id, outcome) =>
      seen.push([id, outcome.ok]),
    );
    expect(seen).toEqual([
      ["a", true],
      ["b", false],
    ]);
  });
});
