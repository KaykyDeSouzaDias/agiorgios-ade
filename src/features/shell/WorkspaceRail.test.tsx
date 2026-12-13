import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import type { Workspace } from "@/lib/store";
import { useModalStore } from "./modal.store";
import { TitleBar } from "./TitleBar";
import { WorkspaceRail } from "./WorkspaceRail";

vi.mock("@/lib/appWindow", () => ({
  minimizeWindow: vi.fn(),
  toggleMaximizeWindow: vi.fn(),
  closeWindow: vi.fn(),
}));

const ws = (id: string, name: string, rule: Workspace["rule"] = "careful"): Workspace => ({
  id,
  name,
  slug: id,
  rule,
  presets: [],
});

describe("WorkspaceRail", () => {
  beforeEach(() => {
    useModalStore.setState({ modal: null });
    useWorkspacesStore.setState({
      workspaces: [ws("a", "Trabalho"), ws("b", "Pessoal", "free")],
      activeId: "a",
    });
  });

  it("opens the New session dialog for the open workspace, and is off with none open", () => {
    const { unmount } = render(<WorkspaceRail />);
    fireEvent.click(screen.getByRole("button", { name: "Nova sessão" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "newSession", workspaceId: "a" });
    unmount();
    useWorkspacesStore.setState({ activeId: null });
    render(<WorkspaceRail />);
    expect(screen.getByRole("button", { name: "Nova sessão" })).toBeDisabled();
  });

  it("opens the cleanup dialog from Limpeza de pastas", () => {
    render(<WorkspaceRail />);
    fireEvent.click(screen.getByRole("button", { name: "Limpeza de pastas" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "cleanup" });
  });

  it("lists workspaces and outlines the active one", () => {
    render(<WorkspaceRail />);
    expect(screen.getByRole("button", { name: /^Trabalho/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: /^Pessoal/ })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("button", { name: "Início" })).not.toHaveAttribute("aria-current");
  });

  it("switches workspace and goes home", () => {
    render(<WorkspaceRail />);
    fireEvent.click(screen.getByRole("button", { name: /^Pessoal/ }));
    expect(useWorkspacesStore.getState().activeId).toBe("b");
    fireEvent.click(screen.getByRole("button", { name: "Início" }));
    expect(useWorkspacesStore.getState().activeId).toBeNull();
  });

  it("opens the edit dialog from the menu a right click opens, and has no pencil button", async () => {
    render(<WorkspaceRail />);
    expect(screen.queryByRole("button", { name: /^Editar/ })).toBeNull();
    expect(fireEvent.contextMenu(screen.getByRole("button", { name: /^Pessoal/ }))).toBe(false);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Editar Pessoal" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "editWorkspace", id: "b" });
  });

  it("opens the new workspace dialog from the plus button", () => {
    render(<WorkspaceRail />);
    fireEvent.click(screen.getByRole("button", { name: "Novo workspace" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "newWorkspace" });
  });
});

describe("WorkspaceRail collapsed", () => {
  it("keeps every action as an icon with its name in aria-label, and hides the session list and pencil", () => {
    useWorkspacesStore.setState({ workspaces: [ws("a", "Trabalho")], activeId: "a" });
    render(<WorkspaceRail collapsed />);
    expect(screen.getByRole("button", { name: "Início" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Trabalho" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Nova sessão" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Limpeza de pastas" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar Trabalho" })).toBeNull();
    expect(screen.queryByText("Workspaces")).toBeNull();
  });
});

describe("TitleBar workspace label", () => {
  it("names the active workspace with its rule, and nothing at home", () => {
    useWorkspacesStore.setState({ workspaces: [ws("a", "Trabalho")], activeId: "a" });
    const { unmount } = render(<TitleBar />);
    expect(screen.getByRole("banner")).toHaveTextContent("Agiorgios· Trabalho (Cuidadoso)");
    unmount();
    useWorkspacesStore.setState({ activeId: null });
    render(<TitleBar />);
    expect(screen.getByRole("banner")).not.toHaveTextContent("Trabalho");
  });
});
