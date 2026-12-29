import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({
  gitBranches: vi.fn(),
  repoIgnoredFiles: vi.fn(),
  previewWorktree: vi.fn(),
  queueCreate: vi.fn(),
  pickFolder: vi.fn(),
}));
vi.mock("@/lib/funnel", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/funnel")),
  gitBranches: api.gitBranches,
  repoIgnoredFiles: api.repoIgnoredFiles,
}));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  previewWorktree: api.previewWorktree,
}));
vi.mock("@/lib/dialog", () => ({ pickFolder: api.pickFolder }));
vi.mock("./queue", () => ({ queueCreate: api.queueCreate }));

import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { NewSessionModal } from "./NewSessionModal";
import { useQueueStore, type CreateRequest } from "./queue.store";
import { useSessionsStore } from "./sessions.store";

const API = "C:\\repos\\api";
const workspace: Workspace = {
  id: "w1",
  name: "Trabalho",
  slug: "trabalho",
  rule: "careful",
  presets: [{ name: "api", path: API }],
};
const created: Session = {
  id: "s1",
  workspaceId: "w1",
  name: "feat/x",
  repo: API,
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
};

function setUp(onClose = vi.fn(), initialRepo?: string) {
  render(<NewSessionModal workspace={workspace} initialRepo={initialRepo} onClose={onClose} />);
  return onClose;
}

async function submit() {
  const button = screen.getByRole("button", { name: "Create session" });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
}

async function ready() {
  await waitFor(() => expect(screen.getByLabelText("Base branch")).toHaveTextContent("main"));
}

describe("NewSessionModal", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.gitBranches.mockResolvedValue({ current: "main", branches: ["develop", "main"] });
    api.repoIgnoredFiles.mockResolvedValue([]);
    api.previewWorktree.mockResolvedValue("C:\\data\\wt\\trabalho\\api-feat-x");
    useQueueStore.setState({ jobs: [] });
    useSessionsStore.setState({ sessions: [], selectedId: null });
    useWorkspacesStore.setState({ workspaces: [workspace], activeId: "w1", error: null });
  });

  it("starts on the first preset, defaults the base to the branch the repo is on", async () => {
    setUp();
    expect(screen.getByLabelText("Repository")).toHaveTextContent(API);
    await ready();
    expect(api.gitBranches).toHaveBeenCalledWith(API);
    expect(screen.getByRole("button", { name: "Create session" })).toBeDisabled();
  });

  it("previews the worktree path once the branch is typed", async () => {
    setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    expect(await screen.findByText(/api-feat-x/)).toBeInTheDocument();
    expect(api.previewWorktree).toHaveBeenCalledWith("w1", API, "feat/x");
  });

  const request: CreateRequest = {
    workspaceId: "w1",
    repo: API,
    base: "main",
    branch: "feat/x",
    mode: "new",
    name: "Rate limit",
    savePreset: false,
    continueOnPullFailure: false,
    copyIgnored: [],
  };

  it("queues the session and closes at once", async () => {
    const onClose = setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    fireEvent.change(screen.getByLabelText("Session name (optional)"), {
      target: { value: "Rate limit" },
    });
    await submit();

    expect(api.queueCreate).toHaveBeenCalledWith(request);
    expect(onClose).toHaveBeenCalled();
  });

  it("refuses a branch that is already in the queue", async () => {
    useQueueStore.setState({
      jobs: [{ kind: "create", id: "c", request, status: "queued", seen: false, toast: false }],
    });
    setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    expect(screen.getByRole("alert")).toHaveTextContent("already being created");
    expect(screen.getByRole("button", { name: "Create session" })).toBeDisabled();
  });

  it("refills the form from a creation that failed", async () => {
    render(
      <NewSessionModal
        workspace={workspace}
        draft={{ ...request, base: "develop" }}
        onClose={vi.fn()}
      />,
    );
    await waitFor(() => expect(screen.getByLabelText("Base branch")).toHaveTextContent("develop"));
    expect(screen.getByLabelText("Branch name")).toHaveValue("feat/x");
    expect(screen.getByLabelText("Session name (optional)")).toHaveValue("Rate limit");
  });

  it("copies the ignored files, leaving folders unmarked until the user picks them", async () => {
    api.repoIgnoredFiles.mockResolvedValue([".env", "node_modules/", "debug.log"]);
    setUp();
    await ready();
    expect(await screen.findByRole("checkbox", { name: ".env" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "node_modules/" })).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "node_modules/" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "debug.log" }));
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    await submit();

    expect(api.queueCreate.mock.calls[0]?.[0]).toMatchObject({
      copyIgnored: [".env", "node_modules/"],
    });
  });

  it("keeps the files chosen in a creation that failed", async () => {
    api.repoIgnoredFiles.mockResolvedValue([".env", "node_modules/"]);
    render(
      <NewSessionModal
        workspace={workspace}
        draft={{ ...request, copyIgnored: ["node_modules/"] }}
        onClose={vi.fn()}
      />,
    );
    expect(await screen.findByRole("checkbox", { name: "node_modules/" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: ".env" })).not.toBeChecked();
  });

  it("says so when the ignored files cannot be listed, and still creates the session", async () => {
    api.repoIgnoredFiles.mockRejectedValue({ kind: "git", message: "boom" });
    setUp();
    await ready();
    expect(await screen.findByText(/Could not list the git-ignored files/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    expect(screen.getByRole("button", { name: "Create session" })).toBeEnabled();
  });

  it("refuses a branch that already exists, before touching git", async () => {
    setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "develop" } });
    expect(screen.getByRole("alert")).toHaveTextContent("That branch already exists");
    expect(screen.getByRole("button", { name: "Create session" })).toBeDisabled();
  });

  it("refuses a branch another session already uses in this repo", async () => {
    useSessionsStore.setState({
      sessions: [{ ...created, repo: "c:/repos/api", branch: "feat/x" }],
    });
    setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    expect(screen.getByRole("alert")).toHaveTextContent("A session for this branch already exists");
  });

  it("opens an existing branch picked from the list", async () => {
    setUp();
    await ready();
    fireEvent.click(screen.getByRole("radio", { name: "Existing branch" }));
    fireEvent.keyDown(screen.getByLabelText("Branch"), { key: "Enter" });
    fireEvent.click(await screen.findByRole("option", { name: "develop" }));
    await submit();
    expect(api.queueCreate.mock.calls[0]?.[0]).toMatchObject({
      mode: "existing",
      branch: "develop",
    });
  });

  it("picks another folder and can save it as a preset of the workspace", async () => {
    api.pickFolder.mockResolvedValue("D:\\work\\web");
    const onClose = setUp();
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Other folder…" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Repository")).toHaveTextContent("D:\\work\\web"),
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: /Save this folder as a workspace preset/ }),
    );
    await ready();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    await submit();

    expect(onClose).toHaveBeenCalled();
    expect(api.queueCreate).toHaveBeenCalledWith(
      expect.objectContaining({ repo: "D:\\work\\web", savePreset: true }),
    );
  });

  it("starts on the preset the user came from", () => {
    setUp(vi.fn(), "D:\\other");
    expect(screen.getByLabelText("Repository")).toHaveTextContent("D:\\other");
  });

  it("says when the folder is not a git repo", async () => {
    api.gitBranches.mockRejectedValue({ kind: "git", message: "not a repo" });
    setUp();
    expect(await screen.findByText(/Could not read the branches/)).toBeInTheDocument();
  });

  it("closes without doing anything on Cancel", () => {
    const onClose = setUp();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(api.queueCreate).not.toHaveBeenCalled();
  });
});
