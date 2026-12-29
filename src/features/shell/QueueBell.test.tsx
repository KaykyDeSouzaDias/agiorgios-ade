import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const api = vi.hoisted(() => ({ revealSessionFolder: vi.fn(), queueCreate: vi.fn() }));
vi.mock("@/features/sessions/queue", () => ({ queueCreate: api.queueCreate }));
vi.mock("@/lib/system", () => ({ revealSessionFolder: api.revealSessionFolder }));

import {
  useQueueStore,
  type CreateJob,
  type CreateRequest,
  type SaveJob,
} from "@/features/sessions/queue.store";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { useModalStore } from "./modal.store";
import { QueueBell } from "./QueueBell";
import { QueueToasts } from "./QueueToasts";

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
const openBell = (name: string | RegExp = "Session queue") =>
  fireEvent.pointerDown(screen.getByRole("button", { name }), { button: 0, ctrlKey: false });

const job = (id: string, extra: Partial<SaveJob>): SaveJob => ({
  kind: "save",
  id,
  session: session(id),
  worktree: `C:/wt/${id}`,
  acceptIgnoredLoss: false,
  status: "queued",
  seen: false,
  toast: false,
  ...extra,
});

describe("QueueBell", () => {
  beforeEach(() => {
    useQueueStore.setState({ jobs: [] });
    api.revealSessionFolder.mockReset();
  });

  it("has no badge when the queue is empty and says so when opened", () => {
    render(<QueueBell />);
    openBell();
    expect(screen.getByText("Nothing in the queue.")).toBeInTheDocument();
  });

  it("badges what is running and lists each job with its state", () => {
    useQueueStore.setState({
      jobs: [
        job("a", { status: "running" }),
        job("b", { status: "queued" }),
        job("c", { status: "done" }),
        job("d", { status: "failed", message: "folder in use" }),
      ],
    });
    render(<QueueBell />);
    openBell("Session queue (4)");
    expect(screen.getByText("Session a")).toBeInTheDocument();
    expect(screen.getByText("Saving…")).toBeInTheDocument();
    expect(screen.getByText("Waiting…")).toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(screen.getByText("folder in use")).toBeInTheDocument();
    // Opening it read the finished ones; the two still running keep counting.
    expect(
      screen.getByRole("button", { name: "Session queue (2)", hidden: true }),
    ).toBeInTheDocument();
  });

  it("clears the finished jobs and keeps the running ones", () => {
    useQueueStore.setState({
      jobs: [job("a", { status: "running" }), job("c", { status: "done" })],
    });
    render(<QueueBell />);
    openBell(/Session queue/);
    fireEvent.click(screen.getByRole("button", { name: "Clear finished" }));
    expect(useQueueStore.getState().jobs.map((j) => j.id)).toEqual(["a"]);
  });

  it("names the files left behind and opens the folder", async () => {
    useQueueStore.setState({
      jobs: [job("a", { status: "failed", message: "x", leftovers: ["bash.exe.stackdump"] })],
    });
    api.revealSessionFolder.mockResolvedValue(null);
    render(<QueueBell />);
    openBell(/Session queue/);
    expect(screen.getByText("bash.exe.stackdump")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open folder" }));
    expect(api.revealSessionFolder).toHaveBeenCalledWith("a");

    api.revealSessionFolder.mockRejectedValueOnce("nope");
    fireEvent.click(screen.getByRole("button", { name: "Open folder" }));
    expect(await screen.findByText(/Could not open the folder/)).toBeInTheDocument();
  });
});

describe("QueueToasts", () => {
  beforeEach(() => useQueueStore.setState({ jobs: [] }));

  it("tells the user a save finished or failed, and dismisses it", () => {
    useQueueStore.setState({
      jobs: [
        job("a", { status: "done", toast: true }),
        job("b", { status: "failed", toast: true }),
        job("c", { status: "done", toast: false }),
      ],
    });
    render(<QueueToasts />);
    expect(screen.getByText("“Session a” was saved.")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not save “Session b”.");
    expect(screen.queryByText(/Session c/)).toBeNull();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Dismiss notification" })[0] as HTMLElement,
    );
    expect(useQueueStore.getState().jobs.find((j) => j.id === "a")?.toast).toBe(false);
  });
});

const request: CreateRequest = {
  workspaceId: "w1",
  repo: "C:/repos/api",
  base: "main",
  branch: "feat/new",
  mode: "new",
  name: "",
  savePreset: false,
  continueOnPullFailure: false,
  copyIgnored: [],
};

const creation = (extra: Partial<CreateJob>): CreateJob => ({
  kind: "create",
  id: "c",
  request,
  status: "queued",
  seen: false,
  toast: false,
  ...extra,
});

describe("QueueBell: session creation", () => {
  beforeEach(() => {
    api.queueCreate.mockReset();
    useQueueStore.setState({ jobs: [] });
    useModalStore.setState({ modal: null });
    useSessionsStore.setState({ sessions: [session("n")], selectedId: null, openTabs: [] });
    useWorkspacesStore.setState({ activeId: null });
  });

  function show(job: CreateJob) {
    useQueueStore.setState({ jobs: [job] });
    render(<QueueBell />);
    openBell(/Session queue/);
  }

  it("says a session is being created", () => {
    show(creation({ status: "running" }));
    expect(screen.getByText("feat/new")).toBeInTheDocument();
    expect(screen.getByText("Creating…")).toBeInTheDocument();
  });

  it("opens the session that was created", () => {
    show(creation({ status: "done", session: session("n") }));
    fireEvent.click(screen.getByRole("button", { name: "Open session" }));
    expect(useWorkspacesStore.getState().activeId).toBe("w1");
    expect(useSessionsStore.getState().selectedId).toBe("n");
  });

  it("retries from the local base after a failed pull", () => {
    show(creation({ status: "failed", message: "pull failed", pullFailed: true }));
    fireEvent.click(screen.getByRole("button", { name: "Open with the local base" }));
    expect(api.queueCreate).toHaveBeenCalledWith({ ...request, continueOnPullFailure: true });
  });

  it("reopens the form filled in to fix a failed creation", () => {
    show(creation({ status: "failed", message: "folder exists" }));
    expect(screen.queryByRole("button", { name: "Open with the local base" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Review and retry" }));
    expect(useModalStore.getState().modal).toEqual({
      kind: "newSession",
      workspaceId: "w1",
      draft: request,
    });
  });

  it("says what was not copied, in the list and in a toast that stays", () => {
    useQueueStore.setState({
      jobs: [creation({ status: "done", toast: true, warning: "not copied: .env" })],
    });
    render(<QueueToasts />);
    expect(screen.getByRole("status")).toHaveTextContent("not copied: .env");
    show(useQueueStore.getState().jobs[0] as CreateJob);
    expect(screen.getAllByText("not copied: .env")).toHaveLength(2);
  });

  it("toasts the result of a creation", () => {
    useQueueStore.setState({
      jobs: [
        creation({ status: "done", toast: true }),
        creation({ id: "d", status: "failed", toast: true }),
      ],
    });
    render(<QueueToasts />);
    expect(screen.getByText("“feat/new” was created.")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not create “feat/new”.");
  });
});
