import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useModalStore } from "@/features/shell/modal.store";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import type { Session, Workspace } from "@/lib/store";
import { lastDayLabels } from "./weekdays";
import { WorkspaceHome } from "./WorkspaceHome";

const workspace: Workspace = {
  id: "w1",
  name: "Trabalho",
  slug: "trabalho",
  rule: "careful",
  presets: [
    { name: "agiorgios-api", path: "C:\\repos\\agiorgios-api", preparationCommand: "cargo fetch" },
    { name: "agiorgios-desktop", path: "C:\\repos\\agiorgios-desktop" },
  ],
};

const session = (id: string, status: Session["status"]): Session => ({
  id,
  workspaceId: "w1",
  name: id,
  repo: "C:\\repos\\agiorgios-api",
  branch: `feat/${id}`,
  baseBranch: "main",
  status,
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
});

describe("WorkspaceHome", () => {
  beforeEach(() => {
    useSessionsStore.setState({ sessions: [], selectedId: null });
    useModalStore.setState({ modal: null });
  });

  it("introduces an empty workspace: name, rule, zero open sessions and the call to start", () => {
    render(<WorkspaceHome workspace={workspace} />);
    expect(screen.getByRole("heading", { level: 1, name: "Trabalho" })).toBeInTheDocument();
    expect(screen.getByText("Cuidadoso")).toBeInTheDocument();
    expect(screen.getByText("0 sessões abertas")).toBeInTheDocument();
    expect(screen.getByText(/Nenhuma sessão ativa neste workspace no momento/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nova sessão" })).toBeEnabled();
  });

  it("opens the edit dialog from the Editar workspace button in the header", () => {
    render(<WorkspaceHome workspace={workspace} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar workspace" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "editWorkspace", id: "w1" });
  });

  it("opens the New session dialog from the header and from a repo card", () => {
    render(<WorkspaceHome workspace={workspace} />);
    fireEvent.click(screen.getByRole("button", { name: "Nova sessão" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "newSession", workspaceId: "w1" });
    fireEvent.click(screen.getAllByRole("button", { name: "Abrir sessão →" })[1] as HTMLElement);
    expect(useModalStore.getState().modal).toEqual({
      kind: "newSession",
      workspaceId: "w1",
      repo: "C:\\repos\\agiorgios-desktop",
    });
  });

  it("counts real sessions, singular and plural", () => {
    useSessionsStore.setState({ sessions: [session("a", "active")] });
    const { unmount } = render(<WorkspaceHome workspace={workspace} />);
    expect(screen.getByText("1 sessão aberta")).toBeInTheDocument();
    expect(screen.getByText("1 ativas · 0 guardadas neste workspace.")).toBeInTheDocument();
    unmount();

    useSessionsStore.setState({
      sessions: [session("a", "active"), session("b", "active"), session("c", "saved")],
    });
    render(<WorkspaceHome workspace={workspace} />);
    expect(screen.getByText("2 sessões abertas")).toBeInTheDocument();
    expect(screen.getByText("2 ativas · 1 guardadas neste workspace.")).toBeInTheDocument();
  });

  it("shows a dash on the cards that have no data source yet, and 0 MB with no active worktree", () => {
    render(<WorkspaceHome workspace={workspace} />);
    expect(screen.getByText("Sessões concluídas")).toBeInTheDocument();
    expect(screen.getByText("Tempo em agentes (7d)")).toBeInTheDocument();
    expect(screen.getByText("0 MB")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("does not claim a disk size while a worktree is active", () => {
    useSessionsStore.setState({ sessions: [session("a", "active")] });
    render(<WorkspaceHome workspace={workspace} />);
    expect(screen.queryByText("0 MB")).toBeNull();
  });

  it("draws the activity chart without invented numbers", () => {
    render(<WorkspaceHome workspace={workspace} />);
    expect(
      screen.getByRole("img", { name: "Gráfico de barras com as sessões dos últimos 7 dias" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Hoje")).toBeInTheDocument();
    expect(screen.getByText("Pico de sessões paralelas: —")).toBeInTheDocument();
    expect(screen.getByText("Commits locais na semana: —")).toBeInTheDocument();
  });

  it("lists the repositories with their preparation script and the workspace rule", () => {
    render(<WorkspaceHome workspace={workspace} />);
    expect(screen.getByText("2 presets")).toBeInTheDocument();
    expect(screen.getByText("C:\\repos\\agiorgios-api")).toBeInTheDocument();
    expect(screen.getByText("Script: cargo fetch")).toBeInTheDocument();
    expect(screen.getByText("Sem comando de preparação")).toBeInTheDocument();
    expect(screen.getByText("Regra: agentes não dão push nem abrem PR")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Abrir sessão →" })).toHaveLength(2);
  });

  it("states the free rule and an empty repository list", () => {
    render(<WorkspaceHome workspace={{ ...workspace, rule: "free", presets: [] }} />);
    expect(screen.getByText("Regra: agentes podem dar push e abrir PR")).toBeInTheDocument();
    expect(screen.getByText("Nenhum repositório cadastrado.")).toBeInTheDocument();
  });

  it("opens the edit dialog from Configurar", () => {
    render(<WorkspaceHome workspace={workspace} />);
    fireEvent.click(screen.getByRole("button", { name: "Configurar" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "editWorkspace", id: "w1" });
  });
});

describe("lastDayLabels", () => {
  it("gives seven labels ending with Hoje, counting back from the given day", () => {
    const labels = lastDayLabels(new Date(2026, 11, 5)); // Saturday
    expect(labels).toEqual(["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Hoje"]);
  });
});
