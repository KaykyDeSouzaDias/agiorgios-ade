import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({
  worktreePath: vi.fn(),
  diffChangedFiles: vi.fn(),
  sessionIgnoredFiles: vi.fn(),
  saveSessionFlow: vi.fn(),
  resumeSessionFlow: vi.fn(),
  deleteSessionFlow: vi.fn(),
  revealSessionFolder: vi.fn(),
}));
vi.mock("@/lib/system", () => ({ revealSessionFolder: api.revealSessionFolder }));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  worktreePath: api.worktreePath,
}));
vi.mock("@/lib/diff", () => ({ diffChangedFiles: api.diffChangedFiles }));
vi.mock("@/lib/funnel", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/funnel")),
  sessionIgnoredFiles: api.sessionIgnoredFiles,
}));
vi.mock("./lifecycle", () => ({
  saveSessionFlow: api.saveSessionFlow,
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
    api.saveSessionFlow.mockResolvedValue({ ok: true });
  });

  it("says how many changes become the WIP commit and saves", async () => {
    const onClose = vi.fn();
    render(<SaveSessionModal session={session} onClose={onClose} />);
    expect(
      await screen.findByText(/2 arquivo\(s\) alterado\(s\) vão para um commit WIP/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Guardar sessão" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.saveSessionFlow).toHaveBeenCalledWith(session, "C:/wt", false);
  });

  it("says when there is nothing to commit", async () => {
    api.diffChangedFiles.mockResolvedValue([]);
    render(<SaveSessionModal session={session} onClose={vi.fn()} />);
    expect(await screen.findByText(/nada para commitar/)).toBeInTheDocument();
  });

  it("lists the ignored files and needs the user to accept losing them", async () => {
    const many = Array.from({ length: 10 }, (_, i) => `f${i}.env`);
    api.sessionIgnoredFiles.mockResolvedValue(many);
    const onClose = vi.fn();
    render(<SaveSessionModal session={session} onClose={onClose} />);
    expect(await screen.findByText("f0.env")).toBeInTheDocument();
    expect(screen.getByText("…e mais 2")).toBeInTheDocument();
    const save = screen.getByRole("button", { name: "Guardar sessão" });
    expect(save).toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox"));
    expect(save).toBeEnabled();
    fireEvent.click(save);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.saveSessionFlow).toHaveBeenCalledWith(session, "C:/wt", true);
  });

  it("shows a failure, and asks again when new ignored files appeared meanwhile", async () => {
    api.saveSessionFlow.mockResolvedValue({ ok: false, message: "mudou", ignored: [".env"] });
    const onClose = vi.fn();
    render(<SaveSessionModal session={session} onClose={onClose} />);
    await screen.findByText(/commit WIP/);
    fireEvent.click(screen.getByRole("button", { name: "Guardar sessão" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("mudou");
    expect(screen.getByText(".env")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar sessão" })).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("names the files Save will not delete and opens the folder for the user", async () => {
    api.saveSessionFlow.mockResolvedValue({
      ok: false,
      message: "x",
      leftovers: ["bash.exe.stackdump"],
    });
    api.revealSessionFolder.mockResolvedValue(null);
    render(<SaveSessionModal session={session} onClose={vi.fn()} />);
    await screen.findByText(/commit WIP/);
    fireEvent.click(screen.getByRole("button", { name: "Guardar sessão" }));

    expect(await screen.findByText("bash.exe.stackdump")).toBeInTheDocument();
    expect(screen.getByText(/Sobraram arquivos/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Abrir pasta" }));
    await waitFor(() => expect(api.revealSessionFolder).toHaveBeenCalledWith("s1"));
    expect(screen.queryByText(/Não consegui abrir a pasta/)).toBeNull();

    api.revealSessionFolder.mockRejectedValueOnce("file-manager-not-found");
    fireEvent.click(screen.getByRole("button", { name: "Abrir pasta" }));
    expect(await screen.findByText(/Não consegui abrir a pasta/)).toBeInTheDocument();
  });

  it("can still be saved when the preview cannot be read", async () => {
    api.diffChangedFiles.mockRejectedValue("x");
    render(<SaveSessionModal session={session} onClose={vi.fn()} />);
    expect(await screen.findByText(/nada para commitar/)).toBeInTheDocument();
  });
});

describe("DeleteSessionModal", () => {
  beforeEach(() => Object.values(api).forEach((m) => m.mockReset()));

  it("is an alert that says the branch stays, and deletes on confirm", async () => {
    api.deleteSessionFlow.mockResolvedValue({ ok: true });
    const onClose = vi.fn();
    render(<DeleteSessionModal session={session} onClose={onClose} />);
    expect(screen.getByRole("alertdialog", { name: "Excluir “Rate limit”?" })).toBeInTheDocument();
    expect(screen.getByText(/feat\/x continua no repositório/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Excluir sessão" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.deleteSessionFlow).toHaveBeenCalledWith(session);
  });

  it("stays open and says why when the deletion fails", async () => {
    api.deleteSessionFlow.mockResolvedValue({ ok: false, message: "disco cheio" });
    const onClose = vi.fn();
    render(<DeleteSessionModal session={session} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Excluir sessão" }));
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
    fireEvent.click(screen.getByRole("button", { name: "Retomar sessão" }));
    await waitFor(() => expect(api.resumeSessionFlow).toHaveBeenCalled());
    expect(api.resumeSessionFlow.mock.calls[0]?.[1]).toEqual(workspace);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a refusal or a failed preparation command", async () => {
    api.resumeSessionFlow.mockResolvedValueOnce({ ok: false, message: "pasta existe" });
    render(<SavedSession session={{ ...session, status: "saved" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Retomar sessão" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("pasta existe");

    api.resumeSessionFlow.mockResolvedValueOnce({ ok: true, warning: "preparação falhou" });
    fireEvent.click(screen.getByRole("button", { name: "Retomar sessão" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("preparação falhou"));
  });

  it("opens the delete confirmation", () => {
    render(<SavedSession session={{ ...session, status: "saved" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Excluir sessão" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "deleteSession", sessionId: "s1" });
  });
});
