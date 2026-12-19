import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const api = vi.hoisted(() => ({ revealSessionFolder: vi.fn() }));
vi.mock("@/lib/system", () => ({ revealSessionFolder: api.revealSessionFolder }));

import { useSaveQueueStore, type SaveJob } from "@/features/sessions/saveQueue.store";
import { SaveQueueBell } from "./SaveQueueBell";
import { SaveToasts } from "./SaveToasts";

const session = (id: string): Session => ({
  id,
  workspaceId: "w1",
  name: `Session ${id}`,
  repo: "C:/repos/api",
  branch: "feat/x",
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
const openBell = (name: string | RegExp = "Save queue") =>
  fireEvent.pointerDown(screen.getByRole("button", { name }), { button: 0, ctrlKey: false });

const job = (id: string, extra: Partial<SaveJob>): SaveJob => ({
  session: session(id),
  worktree: `C:/wt/${id}`,
  acceptIgnoredLoss: false,
  status: "queued",
  seen: false,
  toast: false,
  ...extra,
});

describe("SaveQueueBell", () => {
  beforeEach(() => {
    useSaveQueueStore.setState({ jobs: [] });
    api.revealSessionFolder.mockReset();
  });

  it("has no badge when the queue is empty and says so when opened", () => {
    render(<SaveQueueBell />);
    openBell();
    expect(screen.getByText("Nothing in the queue.")).toBeInTheDocument();
  });

  it("badges what is running and lists each job with its state", () => {
    useSaveQueueStore.setState({
      jobs: [
        job("a", { status: "saving" }),
        job("b", { status: "queued" }),
        job("c", { status: "done" }),
        job("d", { status: "failed", message: "folder in use" }),
      ],
    });
    render(<SaveQueueBell />);
    openBell("Save queue (4)");
    expect(screen.getByText("Session a")).toBeInTheDocument();
    expect(screen.getByText("Saving…")).toBeInTheDocument();
    expect(screen.getByText("Waiting…")).toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(screen.getByText("folder in use")).toBeInTheDocument();
    // Opening it read the finished ones; the two still running keep counting.
    expect(
      screen.getByRole("button", { name: "Save queue (2)", hidden: true }),
    ).toBeInTheDocument();
  });

  it("clears the finished jobs and keeps the running ones", () => {
    useSaveQueueStore.setState({
      jobs: [job("a", { status: "saving" }), job("c", { status: "done" })],
    });
    render(<SaveQueueBell />);
    openBell(/Save queue/);
    fireEvent.click(screen.getByRole("button", { name: "Clear finished" }));
    expect(useSaveQueueStore.getState().jobs.map((j) => j.session.id)).toEqual(["a"]);
  });

  it("names the files left behind and opens the folder", async () => {
    useSaveQueueStore.setState({
      jobs: [job("a", { status: "failed", message: "x", leftovers: ["bash.exe.stackdump"] })],
    });
    api.revealSessionFolder.mockResolvedValue(null);
    render(<SaveQueueBell />);
    openBell(/Save queue/);
    expect(screen.getByText("bash.exe.stackdump")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open folder" }));
    expect(api.revealSessionFolder).toHaveBeenCalledWith("a");

    api.revealSessionFolder.mockRejectedValueOnce("nope");
    fireEvent.click(screen.getByRole("button", { name: "Open folder" }));
    expect(await screen.findByText(/Could not open the folder/)).toBeInTheDocument();
  });
});

describe("SaveToasts", () => {
  beforeEach(() => useSaveQueueStore.setState({ jobs: [] }));

  it("tells the user a save finished or failed, and dismisses it", () => {
    useSaveQueueStore.setState({
      jobs: [
        job("a", { status: "done", toast: true }),
        job("b", { status: "failed", toast: true }),
        job("c", { status: "done", toast: false }),
      ],
    });
    render(<SaveToasts />);
    expect(screen.getByText("“Session a” was saved.")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not save “Session b”.");
    expect(screen.queryByText(/Session c/)).toBeNull();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Dismiss notification" })[0] as HTMLElement,
    );
    expect(useSaveQueueStore.getState().jobs.find((j) => j.session.id === "a")?.toast).toBe(false);
  });
});
