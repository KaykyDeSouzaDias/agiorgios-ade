import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import App from "./App";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";

afterEach(() => useWorkspacesStore.setState({ workspaces: [], activeId: null }));

describe("App", () => {
  it("shows the empty state while no workspace is open", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Nenhum workspace aberto" })).toBeInTheDocument();
  });

  it("shows the workspace page, with no terminal, for the open workspace", () => {
    useWorkspacesStore.setState({
      workspaces: [
        {
          id: "w1",
          name: "Trabalho",
          slug: "trabalho",
          rule: "careful",
          presets: [{ name: "api", path: "C:\\repos\\api" }],
        },
      ],
      activeId: "w1",
    });
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "Trabalho" })).toBeInTheDocument();
    expect(screen.getByText("0 sessões abertas")).toBeInTheDocument();
    expect(screen.getByText("C:\\repos\\api")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Nenhum workspace aberto" })).toBeNull();
    expect(document.querySelector(".xterm")).toBeNull();
  });

  it("says so when the workspace has no repositories", () => {
    useWorkspacesStore.setState({
      workspaces: [{ id: "w1", name: "T", slug: "t", rule: "free", presets: [] }],
      activeId: "w1",
    });
    render(<App />);
    expect(screen.getByText("Nenhum repositório cadastrado.")).toBeInTheDocument();
    expect(screen.getByText("Livre")).toBeInTheDocument();
  });

  it("shows the selected session instead of the workspace page, with tabs in the strip", () => {
    useWorkspacesStore.setState({
      workspaces: [{ id: "w1", name: "Trabalho", slug: "trabalho", rule: "free", presets: [] }],
      activeId: "w1",
    });
    useSessionsStore.setState({
      sessions: [
        {
          id: "s1",
          workspaceId: "w1",
          name: "Rate limit",
          repo: "C:/api",
          branch: "feat/x",
          baseBranch: "main",
          status: "saved",
          conversations: [],
          panes: [],
          layout: "",
          notes: "",
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      selectedId: "s1",
      openTabs: ["s1"],
    });
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "Rate limit" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Rate limit", selected: true })).toBeInTheDocument();
    expect(screen.queryByText("0 sessões abertas")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Rate limit" }));
    expect(useSessionsStore.getState().selectedId).toBe("s1");
    useSessionsStore.setState({ sessions: [], selectedId: null, openTabs: [] });
  });

  it("shows the mosaic of running terminals when it is the open page", () => {
    useWorkspacesStore.setState({
      workspaces: [{ id: "w1", name: "T", slug: "t", rule: "free", presets: [] }],
      activeId: "w1",
    });
    useSessionsStore.setState({ mosaic: true });
    render(<App />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Todas — Mosaico de terminais" }),
    ).toBeInTheDocument();
    useSessionsStore.setState({ mosaic: false });
  });
});
