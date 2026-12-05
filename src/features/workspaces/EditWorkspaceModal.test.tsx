import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  loadStore: vi.fn(),
  createWorkspace: vi.fn(),
  updateWorkspace: vi.fn(),
  deleteWorkspace: vi.fn(),
}));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  ...api,
}));

import { ModalHost } from "@/features/shell/ModalHost";
import { useModalStore } from "@/features/shell/modal.store";
import type { Workspace } from "@/lib/store";
import { EditWorkspaceModal } from "./EditWorkspaceModal";
import { useWorkspacesStore } from "./workspaces.store";

const work: Workspace = {
  id: "w1",
  name: "Trabalho",
  slug: "trabalho",
  rule: "careful",
  presets: [],
};

describe("EditWorkspaceModal", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    useModalStore.setState({ modal: null });
    useWorkspacesStore.setState({ workspaces: [work], activeId: "w1", error: null });
  });

  it("starts with the current values, a locked slug, and Salvar disabled until something changes", () => {
    render(<EditWorkspaceModal workspace={work} onClose={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: 'Editar "Trabalho"' })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome do workspace")).toHaveValue("Trabalho");
    expect(screen.getByLabelText("Slug fixo")).toHaveValue("trabalho");
    expect(screen.getByLabelText("Slug fixo")).toHaveAttribute("readonly");
    expect(screen.getByRole("radio", { name: /Cuidadoso/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
  });

  it("sends only the changed fields and closes", async () => {
    api.updateWorkspace.mockResolvedValue({ ...work, name: "Clientes" });
    const onClose = vi.fn();
    render(<EditWorkspaceModal workspace={work} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText("Nome do workspace"), { target: { value: "Clientes" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(api.updateWorkspace).toHaveBeenCalledWith("w1", { name: "Clientes" });
    expect(useWorkspacesStore.getState().workspaces[0]?.name).toBe("Clientes");
  });

  it("changes the rule alone", async () => {
    api.updateWorkspace.mockResolvedValue({ ...work, rule: "free" });
    render(<EditWorkspaceModal workspace={work} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("radio", { name: /Livre/ }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(api.updateWorkspace).toHaveBeenCalledWith("w1", { rule: "free" }));
  });

  it("does not allow an empty name", () => {
    render(<EditWorkspaceModal workspace={work} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Nome do workspace"), { target: { value: "  " } });
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
  });

  it("shows the backend error and stays open", async () => {
    api.updateWorkspace.mockRejectedValue({
      kind: "validation",
      field: "name",
      message: "must not be empty",
    });
    const onClose = vi.fn();
    render(<EditWorkspaceModal workspace={work} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText("Nome do workspace"), { target: { value: "X" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Valor inválido em name");
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("ModalHost", () => {
  beforeEach(() => {
    useWorkspacesStore.setState({ workspaces: [work], activeId: "w1", error: null });
  });

  it("renders nothing when closed, the edit dialog for a known workspace, nothing for an unknown one", () => {
    useModalStore.setState({ modal: null });
    const { rerender } = render(<ModalHost />);
    expect(screen.queryByRole("dialog")).toBeNull();

    useModalStore.setState({ modal: { kind: "editWorkspace", id: "w1" } });
    rerender(<ModalHost />);
    expect(screen.getByRole("dialog", { name: 'Editar "Trabalho"' })).toBeInTheDocument();

    useModalStore.setState({ modal: { kind: "editWorkspace", id: "gone" } });
    rerender(<ModalHost />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renders the new workspace dialog", () => {
    useModalStore.setState({ modal: { kind: "newWorkspace" } });
    render(<ModalHost />);
    expect(screen.getByRole("dialog", { name: "Novo workspace" })).toBeInTheDocument();
  });

  it("renders the new session dialog for a known workspace only", () => {
    useModalStore.setState({ modal: { kind: "newSession", workspaceId: "w1" } });
    const { rerender } = render(<ModalHost />);
    expect(screen.getByRole("dialog", { name: "Nova sessão" })).toBeInTheDocument();

    useModalStore.setState({ modal: { kind: "newSession", workspaceId: "gone" } });
    rerender(<ModalHost />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
