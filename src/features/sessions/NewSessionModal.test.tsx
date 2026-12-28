import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({
  gitBranches: vi.fn(),
  repoIgnoredFiles: vi.fn(),
  previewWorktree: vi.fn(),
  openSession: vi.fn(),
  updateWorkspace: vi.fn(),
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
  updateWorkspace: api.updateWorkspace,
}));
vi.mock("@/lib/dialog", () => ({ pickFolder: api.pickFolder }));
vi.mock("./openSession", () => ({ openSession: api.openSession }));

import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { NewSessionModal } from "./NewSessionModal";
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

async function ready() {
  await waitFor(() => expect(screen.getByLabelText("Base branch")).toHaveTextContent("main"));
}

describe("NewSessionModal", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.gitBranches.mockResolvedValue({ current: "main", branches: ["develop", "main"] });
    api.repoIgnoredFiles.mockResolvedValue([]);
    api.previewWorktree.mockResolvedValue("C:\\data\\wt\\trabalho\\api-feat-x");
    api.openSession.mockResolvedValue({ ok: true, session: created });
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

  it("opens the session, selects it and closes", async () => {
    const onClose = setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    fireEvent.change(screen.getByLabelText("Session name (optional)"), {
      target: { value: "Rate limit" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create session" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.openSession).toHaveBeenCalledWith({
      workspace,
      repo: API,
      base: "main",
      branch: "feat/x",
      mode: "new",
      name: "Rate limit",
      continueOnPullFailure: false,
      copyIgnored: [],
    });
    expect(useSessionsStore.getState().selectedId).toBe("s1");
    expect(api.updateWorkspace).not.toHaveBeenCalled();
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
    fireEvent.click(screen.getByRole("button", { name: "Create session" }));

    await waitFor(() => expect(api.openSession).toHaveBeenCalled());
    expect(api.openSession.mock.calls[0]?.[0]).toMatchObject({
      copyIgnored: [".env", "node_modules/"],
    });
  });

  it("stays open to say what was not copied", async () => {
    api.openSession.mockResolvedValue({ ok: true, session: created, warning: "not copied: .env" });
    const onClose = setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    fireEvent.click(screen.getByRole("button", { name: "Create session" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("not copied: .env");
    expect(useSessionsStore.getState().selectedId).toBe("s1");
    expect(onClose).not.toHaveBeenCalled();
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
    fireEvent.click(screen.getByRole("button", { name: "Create session" }));
    await waitFor(() => expect(api.openSession).toHaveBeenCalled());
    expect(api.openSession.mock.calls[0]?.[0]).toMatchObject({
      mode: "existing",
      branch: "develop",
    });
  });

  it("offers to open from the local base when the pull fails, and shows other errors", async () => {
    api.openSession.mockResolvedValueOnce({ ok: false, message: "pull falhou", pullFailed: true });
    const onClose = setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    fireEvent.click(screen.getByRole("button", { name: "Create session" }));
    expect(await screen.findByText("pull falhou")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open with the local base" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.openSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ continueOnPullFailure: true }),
    );
  });

  it("keeps the dialog open and shows a plain failure", async () => {
    api.openSession.mockResolvedValue({
      ok: false,
      message: "The folder already exists",
      pullFailed: false,
    });
    const onClose = setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Branch name"), { target: { value: "feat/x" } });
    fireEvent.click(screen.getByRole("button", { name: "Create session" }));
    expect(await screen.findByText("The folder already exists")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open with the local base" })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("picks another folder and can save it as a preset of the workspace", async () => {
    api.pickFolder.mockResolvedValue("D:\\work\\web");
    api.updateWorkspace.mockResolvedValue(workspace);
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
    fireEvent.click(screen.getByRole("button", { name: "Create session" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.updateWorkspace).toHaveBeenCalledWith("w1", {
      presets: [
        { name: "api", path: API },
        { name: "web", path: "D:\\work\\web" },
      ],
    });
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
    expect(api.openSession).not.toHaveBeenCalled();
  });
});
