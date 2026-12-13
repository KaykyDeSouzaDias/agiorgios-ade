import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({
  gitBranches: vi.fn(),
  previewWorktree: vi.fn(),
  openSession: vi.fn(),
  updateWorkspace: vi.fn(),
  pickFolder: vi.fn(),
}));
vi.mock("@/lib/funnel", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/funnel")),
  gitBranches: api.gitBranches,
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
  await waitFor(() => expect(screen.getByLabelText("Branch base")).toHaveTextContent("main"));
}

describe("NewSessionModal", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.gitBranches.mockResolvedValue({ current: "main", branches: ["develop", "main"] });
    api.previewWorktree.mockResolvedValue("C:\\data\\wt\\trabalho\\api-feat-x");
    api.openSession.mockResolvedValue({ ok: true, session: created });
    useSessionsStore.setState({ sessions: [], selectedId: null });
    useWorkspacesStore.setState({ workspaces: [workspace], activeId: "w1", error: null });
  });

  it("starts on the first preset, defaults the base to the branch the repo is on", async () => {
    setUp();
    expect(screen.getByLabelText("Repositório")).toHaveTextContent(API);
    await ready();
    expect(api.gitBranches).toHaveBeenCalledWith(API);
    expect(screen.getByRole("button", { name: "Criar sessão" })).toBeDisabled();
  });

  it("previews the worktree path once the branch is typed", async () => {
    setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Nome da branch"), { target: { value: "feat/x" } });
    expect(await screen.findByText(/api-feat-x/)).toBeInTheDocument();
    expect(api.previewWorktree).toHaveBeenCalledWith("w1", API, "feat/x");
  });

  it("opens the session, selects it and closes", async () => {
    const onClose = setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Nome da branch"), { target: { value: "feat/x" } });
    fireEvent.change(screen.getByLabelText("Nome da sessão (opcional)"), {
      target: { value: "Rate limit" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar sessão" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.openSession).toHaveBeenCalledWith({
      workspace,
      repo: API,
      base: "main",
      branch: "feat/x",
      mode: "new",
      name: "Rate limit",
      continueOnPullFailure: false,
    });
    expect(useSessionsStore.getState().selectedId).toBe("s1");
    expect(api.updateWorkspace).not.toHaveBeenCalled();
  });

  it("refuses a branch that already exists, before touching git", async () => {
    setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Nome da branch"), { target: { value: "develop" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Essa branch já existe");
    expect(screen.getByRole("button", { name: "Criar sessão" })).toBeDisabled();
  });

  it("refuses a branch another session already uses in this repo", async () => {
    useSessionsStore.setState({
      sessions: [{ ...created, repo: "c:/repos/api", branch: "feat/x" }],
    });
    setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Nome da branch"), { target: { value: "feat/x" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Já existe uma sessão");
  });

  it("opens an existing branch picked from the list", async () => {
    setUp();
    await ready();
    fireEvent.click(screen.getByRole("radio", { name: "Branch existente" }));
    fireEvent.keyDown(screen.getByLabelText("Branch"), { key: "Enter" });
    fireEvent.click(await screen.findByRole("option", { name: "develop" }));
    fireEvent.click(screen.getByRole("button", { name: "Criar sessão" }));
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
    fireEvent.change(screen.getByLabelText("Nome da branch"), { target: { value: "feat/x" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar sessão" }));
    expect(await screen.findByText("pull falhou")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Abrir com a base local" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.openSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ continueOnPullFailure: true }),
    );
  });

  it("keeps the dialog open and shows a plain failure", async () => {
    api.openSession.mockResolvedValue({
      ok: false,
      message: "A pasta já existe",
      pullFailed: false,
    });
    const onClose = setUp();
    await ready();
    fireEvent.change(screen.getByLabelText("Nome da branch"), { target: { value: "feat/x" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar sessão" }));
    expect(await screen.findByText("A pasta já existe")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Abrir com a base local" })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("picks another folder and can save it as a preset of the workspace", async () => {
    api.pickFolder.mockResolvedValue("D:\\work\\web");
    api.updateWorkspace.mockResolvedValue(workspace);
    const onClose = setUp();
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Outra pasta…" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Repositório")).toHaveTextContent("D:\\work\\web"),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /Salvar esta pasta como preset/ }));
    await ready();
    fireEvent.change(screen.getByLabelText("Nome da branch"), { target: { value: "feat/x" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar sessão" }));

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
    expect(screen.getByLabelText("Repositório")).toHaveTextContent("D:\\other");
  });

  it("says when the folder is not a git repo", async () => {
    api.gitBranches.mockRejectedValue({ kind: "git", message: "not a repo" });
    setUp();
    expect(await screen.findByText(/Não foi possível ler as branches/)).toBeInTheDocument();
  });

  it("closes without doing anything on Cancelar", () => {
    const onClose = setUp();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalled();
    expect(api.openSession).not.toHaveBeenCalled();
  });
});
