import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import App from "./App";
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
    expect(screen.getByText("trabalho")).toBeInTheDocument();
    expect(
      screen.getByText("Nenhuma sessão neste workspace ainda.", { exact: false }),
    ).toBeInTheDocument();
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
});
