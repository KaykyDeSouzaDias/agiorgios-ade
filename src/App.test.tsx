import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";

vi.mock("@/features/terminals/TerminalPane", () => ({
  TerminalPane: () => <div data-testid="terminal" />,
}));

afterEach(() => useWorkspacesStore.setState({ workspaces: [], activeId: null }));

describe("App", () => {
  it("shows the empty state and no terminal while no workspace is open", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Nenhum workspace aberto" })).toBeInTheDocument();
    expect(screen.queryByTestId("terminal")).not.toBeInTheDocument();
  });

  it("shows the terminal of the open workspace", () => {
    useWorkspacesStore.setState({
      workspaces: [{ id: "w1", name: "Trabalho", slug: "trabalho", rule: "careful", presets: [] }],
      activeId: "w1",
    });
    render(<App />);
    expect(screen.getByTestId("terminal")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Nenhum workspace aberto" })).toBeNull();
  });
});
