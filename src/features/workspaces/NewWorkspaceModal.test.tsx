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
const PREP = "Preparation command (optional, uses AGIORGIOS_REPO)";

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
    expect(screen.getByRole("button", { name: "Create workspace" })).toBeDisabled();
    type("Workspace name", "Meu Trabalho");
    expect(screen.getByLabelText("Fixed slug")).toHaveValue("meu-trabalho");
    expect(screen.getByLabelText("Fixed slug")).toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Create workspace" })).toBeEnabled();
  });

  it("creates the workspace with the chosen rule and presets, activates it and closes", async () => {
    api.createWorkspace.mockResolvedValue(created);
    dialog.pickFolder.mockResolvedValue("C:\\repos\\portal-cliente");
    const onClose = vi.fn();
    render(<NewWorkspaceModal onClose={onClose} />);

    type("Workspace name", "Clientes");
    fireEvent.click(screen.getByRole("radio", { name: /Free/ }));
    fireEvent.click(screen.getByRole("button", { name: "+ Add folder" }));
    expect(await screen.findByText("portal-cliente")).toBeInTheDocument();
    type(PREP, "pnpm install");
    fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));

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
    type("Workspace name", "X");
    const add = screen.getByRole("button", { name: "+ Add folder" });
    fireEvent.click(add);
    await waitFor(() => expect(dialog.pickFolder).toHaveBeenCalledTimes(1));
    fireEvent.click(add);
    await screen.findByText("C:\\a");
    fireEvent.click(add);
    await waitFor(() => expect(dialog.pickFolder).toHaveBeenCalledTimes(3));
    expect(screen.getAllByText("C:\\a")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));
    await waitFor(() => expect(api.createWorkspace).toHaveBeenCalled());
    expect(api.createWorkspace).toHaveBeenCalledWith(
      expect.objectContaining({ presets: [{ name: "a", path: "C:\\a" }] }),
    );
  });

  it("removes a preset", async () => {
    dialog.pickFolder.mockResolvedValue("C:\\repos\\api");
    render(<NewWorkspaceModal onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "+ Add folder" }));
    await screen.findByText("C:\\repos\\api");
    fireEvent.click(screen.getByRole("button", { name: "Remove api" }));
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
    type("Workspace name", "X");
    fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid value in presets.name");
    expect(onClose).not.toHaveBeenCalled();
  });
});
