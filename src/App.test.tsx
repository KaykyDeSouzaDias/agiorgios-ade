import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("@/features/terminals/TerminalPane", () => ({
  TerminalPane: () => <div data-testid="terminal" />,
}));

describe("App", () => {
  it("shows the app name and one terminal", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Agiorgios" })).toBeInTheDocument();
    expect(screen.getByTestId("terminal")).toBeInTheDocument();
  });
});
