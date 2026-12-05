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
const dialog = vi.hoisted(() => ({ pickFolder: vi.fn() }));
vi.mock("@/lib/dialog", () => dialog);

import { NewWorkspaceModal } from "./NewWorkspaceModal";
import { useWorkspacesStore } from "./workspaces.store";

const created = { id: "w1", name: "Clientes", slug: "clientes", rule: "careful", presets: [] };
const PREP = "Comando de preparação (opcional, usa AGIORGIOS_REPO)";

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("NewWorkspaceModal", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    dialog.pickFolder.mockReset();
    useWorkspacesStore.setState({ workspaces: [], activeId: null, error: null });
  });

  it("keeps Criar disabled until there is a name and shows the slug as you type", () => {
    render(<NewWorkspaceModal onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Criar workspace" })).toBeDisabled();
    type("Nome do workspace", "Meu Trabalho");
    expect(screen.getByLabelText("Slug fixo")).toHaveValue("meu-trabalho");
    expect(screen.getByLabelText("Slug fixo")).toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Criar workspace" })).toBeEnabled();
  });

  it("creates the workspace with the chosen rule and presets, activates it and closes", async () => {
    api.createWorkspace.mockResolvedValue(created);
    dialog.pickFolder.mockResolvedValue("C:\\repos\\portal-cliente");
    const onClose = vi.fn();
    render(<NewWorkspaceModal onClose={onClose} />);

    type("Nome do workspace", "Clientes");
    fireEvent.click(screen.getByRole("radio", { name: /Livre/ }));
    fireEvent.click(screen.getByRole("button", { name: "+ Adicionar pasta" }));
    expect(await screen.findByText("portal-cliente")).toBeInTheDocument();
    type(PREP, "pnpm install");
    fireEvent.click(screen.getByRole("button", { name: "Criar workspace" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(api.createWorkspace).toHaveBeenCalledWith({
      name: "Clientes",
      rule: "free",
      presets: [
        {
          name: "portal-cliente",
          path: "C:\\repos\\portal-cliente",
          preparationCommand: "pnpm install",
        },
      ],
    });
    expect(useWorkspacesStore.getState().activeId).toBe("w1");
  });

  it("omits an empty preparation command and ignores a cancelled or repeated folder", async () => {
    api.createWorkspace.mockResolvedValue(created);
    dialog.pickFolder
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce("C:\\a")
      .mockResolvedValueOnce("C:\\a");
    render(<NewWorkspaceModal onClose={vi.fn()} />);
    type("Nome do workspace", "X");
    const add = screen.getByRole("button", { name: "+ Adicionar pasta" });
    fireEvent.click(add);
    await waitFor(() => expect(dialog.pickFolder).toHaveBeenCalledTimes(1));
    fireEvent.click(add);
    await screen.findByText("C:\\a");
    fireEvent.click(add);
    await waitFor(() => expect(dialog.pickFolder).toHaveBeenCalledTimes(3));
    expect(screen.getAllByText("C:\\a")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Criar workspace" }));
    await waitFor(() => expect(api.createWorkspace).toHaveBeenCalled());
    expect(api.createWorkspace).toHaveBeenCalledWith(
      expect.objectContaining({ presets: [{ name: "a", path: "C:\\a" }] }),
    );
  });

  it("removes a preset", async () => {
    dialog.pickFolder.mockResolvedValue("C:\\repos\\api");
    render(<NewWorkspaceModal onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "+ Adicionar pasta" }));
    await screen.findByText("C:\\repos\\api");
    fireEvent.click(screen.getByRole("button", { name: "Remover api" }));
    expect(screen.queryByText("C:\\repos\\api")).toBeNull();
  });

  it("shows the backend error in pt-BR and stays open", async () => {
    api.createWorkspace.mockRejectedValue({
      kind: "validation",
      field: "presets.name",
      message: "duplicate preset name",
    });
    const onClose = vi.fn();
    render(<NewWorkspaceModal onClose={onClose} />);
    type("Nome do workspace", "X");
    fireEvent.click(screen.getByRole("button", { name: "Criar workspace" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Valor inválido em presets.name");
    expect(onClose).not.toHaveBeenCalled();
  });
});
