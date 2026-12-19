import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({
  worktreePath: vi.fn(),
  diffChangedFiles: vi.fn(),
  sessionIgnoredFiles: vi.fn(),
  queueSave: vi.fn(),
  resumeSessionFlow: vi.fn(),
  deleteSessionFlow: vi.fn(),
}));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  worktreePath: api.worktreePath,
}));
vi.mock("@/lib/diff", () => ({ diffChangedFiles: api.diffChangedFiles }));
vi.mock("@/lib/funnel", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/funnel")),
  sessionIgnoredFiles: api.sessionIgnoredFiles,
}));
vi.mock("./saveQueue", () => ({ queueSave: api.queueSave }));
vi.mock("./lifecycle", () => ({
  resumeSessionFlow: api.resumeSessionFlow,
  deleteSessionFlow: api.deleteSessionFlow,
}));

import { useModalStore } from "@/features/shell/modal.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { DeleteSessionModal } from "./DeleteSessionModal";
import { SavedSession } from "./SavedSession";
import { SaveSessionModal } from "./SaveSessionModal";

const session: Session = {
  id: "s1",
  workspaceId: "w1",
  name: "Rate limit",
  repo: "C:/repos/api",
  branch: "feat/x",
  baseBranch: "main",
  subdir: "",
  status: "active",
  conversations: [{ paneId: "s1:claude", id: "abc", kind: "claude" }],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
};
const workspace: Workspace = { id: "w1", name: "Work", slug: "work", rule: "careful", presets: [] };

describe("SaveSessionModal", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.worktreePath.mockResolvedValue("C:/wt");
    api.diffChangedFiles.mockResolvedValue([{ path: "a" }, { path: "b" }]);
    api.sessionIgnoredFiles.mockResolvedValue([]);
  });

  it("says how many changes become the WIP commit and saves", async () => {
    const onClose = vi.fn();
    render(<SaveSessionModal session={session} onClose={onClose} />);
    expect(await screen.findByText(/2 changed file\(s\) go into a WIP commit/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save session" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.queueSave).toHaveBeenCalledWith(session, "C:/wt", false);
  });

  it("says when there is nothing to commit", async () => {
    api.diffChangedFiles.mockResolvedValue([]);
    render(<SaveSessionModal session={session} onClose={vi.fn()} />);
    expect(await screen.findByText(/nothing to commit/)).toBeInTheDocument();
  });

  it("lists the ignored files and needs the user to accept losing them", async () => {
    const many = Array.from({ length: 10 }, (_, i) => `f${i}.env`);
    api.sessionIgnoredFiles.mockResolvedValue(many);
    const onClose = vi.fn();
    render(<SaveSessionModal session={session} onClose={onClose} />);
    expect(await screen.findByText("f0.env")).toBeInTheDocument();
    expect(screen.getByText(/…and 2 more/)).toBeInTheDocument();
    const save = screen.getByRole("button", { name: "Save session" });
    expect(save).toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox"));
    expect(save).toBeEnabled();
    fireEvent.click(save);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.queueSave).toHaveBeenCalledWith(session, "C:/wt", true);
  });

  it("can still be saved when the preview cannot be read", async () => {
    api.diffChangedFiles.mockRejectedValue("x");
    render(<SaveSessionModal session={session} onClose={vi.fn()} />);
    expect(await screen.findByText(/nothing to commit/)).toBeInTheDocument();
  });
});

describe("DeleteSessionModal", () => {
  beforeEach(() => Object.values(api).forEach((m) => m.mockReset()));

  it("is an alert that says the branch stays, and deletes on confirm", async () => {
    api.deleteSessionFlow.mockResolvedValue({ ok: true });
    const onClose = vi.fn();
    render(<DeleteSessionModal session={session} onClose={onClose} />);
    expect(screen.getByRole("alertdialog", { name: "Delete “Rate limit”?" })).toBeInTheDocument();
    expect(screen.getByText(/The feat\/x branch stays in the repository/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete session" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.deleteSessionFlow).toHaveBeenCalledWith(session);
  });

  it("stays open and says why when the deletion fails", async () => {
    api.deleteSessionFlow.mockResolvedValue({ ok: false, message: "disco cheio" });
    const onClose = vi.fn();
    render(<DeleteSessionModal session={session} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete session" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("disco cheio");
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("SavedSession", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    useModalStore.setState({ modal: null });
    useWorkspacesStore.setState({ workspaces: [workspace], activeId: "w1", error: null });
  });

  it("describes the saved session and resumes it in its workspace", async () => {
    api.resumeSessionFlow.mockResolvedValue({ ok: true });
    render(<SavedSession session={{ ...session, status: "saved" }} />);
    expect(screen.getByText("feat/x")).toBeInTheDocument();
    expect(screen.getByText("C:/repos/api")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume session" }));
    await waitFor(() => expect(api.resumeSessionFlow).toHaveBeenCalled());
    expect(api.resumeSessionFlow.mock.calls[0]?.[1]).toEqual(workspace);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a refusal or a failed preparation command", async () => {
    api.resumeSessionFlow.mockResolvedValueOnce({ ok: false, message: "pasta existe" });
    render(<SavedSession session={{ ...session, status: "saved" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Resume session" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("pasta existe");

    api.resumeSessionFlow.mockResolvedValueOnce({ ok: true, warning: "preparation failed" });
    fireEvent.click(screen.getByRole("button", { name: "Resume session" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("preparation failed"));
  });

  it("opens the delete confirmation", () => {
    render(<SavedSession session={{ ...session, status: "saved" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete session" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "deleteSession", sessionId: "s1" });
  });
});
