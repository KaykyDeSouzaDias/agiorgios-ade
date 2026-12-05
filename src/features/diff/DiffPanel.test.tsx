import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChangedFile } from "@/lib/diff";

const api = vi.hoisted(() => ({
  diffChangedFiles: vi.fn(),
  diffFile: vi.fn(),
  diffFingerprint: vi.fn(),
}));
vi.mock("@/lib/diff", () => api);

import { DiffPanel } from "./DiffPanel";
import { POLL_MS } from "./useDiff";

const file = (path: string, status: ChangedFile["status"], more: Partial<ChangedFile> = {}) => ({
  path,
  oldPath: null,
  status,
  additions: 2,
  deletions: 1,
  binary: false,
  ...more,
});

const PATCH = "@@ -1,2 +1,2 @@\n keep\n-old line\n+new line\n";

describe("DiffPanel", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.diffFingerprint.mockResolvedValue("f1");
    api.diffChangedFiles.mockResolvedValue([
      file("src/a.ts", "modified"),
      file("src/b.ts", "added"),
    ]);
    api.diffFile.mockResolvedValue({
      path: "src/a.ts",
      diff: PATCH,
      binary: false,
      truncated: false,
    });
  });
  afterEach(() => vi.useRealTimers());

  it("lists the changed files and shows the first one's diff, read only", async () => {
    render(<DiffPanel worktree="C:/wt" onOpenEditor={vi.fn()} error={null} />);
    expect(await screen.findByText("src/b.ts")).toBeInTheDocument();
    expect(screen.getByText("2 arquivos")).toBeInTheDocument();
    expect(await screen.findByText("new line")).toBeInTheDocument();
    expect(screen.getByText("old line")).toBeInTheDocument();
    expect(api.diffFile).toHaveBeenCalledWith("C:/wt", "src/a.ts", undefined);
    expect(screen.queryByRole("button", { name: /commit|stage/i })).toBeNull();
  });

  it("shows another file's diff when it is clicked", async () => {
    render(<DiffPanel worktree="C:/wt" onOpenEditor={vi.fn()} error={null} />);
    fireEvent.click(await screen.findByRole("button", { name: /src\/b.ts/ }));
    await waitFor(() =>
      expect(api.diffFile).toHaveBeenLastCalledWith("C:/wt", "src/b.ts", undefined),
    );
    expect(screen.getByRole("button", { name: /src\/b.ts/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  it("says the worktree is clean", async () => {
    api.diffChangedFiles.mockResolvedValue([]);
    render(<DiffPanel worktree="C:/wt" onOpenEditor={vi.fn()} error={null} />);
    expect(await screen.findByText("Nenhuma alteração ainda.")).toBeInTheDocument();
    expect(screen.getByText("0 arquivos")).toBeInTheDocument();
  });

  it("explains a binary file, an empty diff and a truncated one", async () => {
    api.diffChangedFiles.mockResolvedValue([file("logo.png", "modified", { binary: true })]);
    api.diffFile.mockResolvedValue({ path: "logo.png", diff: "", binary: true, truncated: false });
    const { unmount } = render(<DiffPanel worktree="C:/wt" onOpenEditor={vi.fn()} error={null} />);
    expect(await screen.findByText("Arquivo binário.")).toBeInTheDocument();
    unmount();

    api.diffChangedFiles.mockResolvedValue([file("e.txt", "modified")]);
    api.diffFile.mockResolvedValue({ path: "e.txt", diff: "", binary: false, truncated: false });
    const second = render(<DiffPanel worktree="C:/wt2" onOpenEditor={vi.fn()} error={null} />);
    expect(await screen.findByText("Sem diferenças para mostrar.")).toBeInTheDocument();
    second.unmount();

    api.diffFile.mockResolvedValue({ path: "e.txt", diff: PATCH, binary: false, truncated: true });
    render(<DiffPanel worktree="C:/wt3" onOpenEditor={vi.fn()} error={null} />);
    expect(await screen.findByText(/Diff cortado/)).toBeInTheDocument();
  });

  it("reports a worktree it cannot read", async () => {
    api.diffFingerprint.mockRejectedValue({ kind: "notARepo", message: "x" });
    render(<DiffPanel worktree="C:/wt" onOpenEditor={vi.fn()} error={null} />);
    expect(
      await screen.findByText("Não foi possível ler as alterações desta pasta."),
    ).toBeInTheDocument();
  });

  it("polls the cheap fingerprint and only refetches the files when it moves", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<DiffPanel worktree="C:/wt" onOpenEditor={vi.fn()} error={null} />);
    await screen.findByText("src/b.ts");
    expect(api.diffChangedFiles).toHaveBeenCalledTimes(1);

    await act(() => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(api.diffFingerprint.mock.calls.length).toBeGreaterThan(1);
    expect(api.diffChangedFiles).toHaveBeenCalledTimes(1);

    api.diffFingerprint.mockResolvedValue("f2");
    api.diffChangedFiles.mockResolvedValue([file("src/c.ts", "deleted")]);
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(await screen.findByText("src/c.ts")).toBeInTheDocument();
    expect(screen.getByText("1 arquivo")).toBeInTheDocument();
  });
});
