import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { AppShell } from "./AppShell";

afterEach(() => document.documentElement.classList.remove("dark"));

describe("AppShell", () => {
  it("renders the five regions and the child in the cella", () => {
    render(
      <AppShell>
        <div data-testid="terminal" />
      </AppShell>,
    );
    expect(screen.getByRole("banner")).toHaveTextContent("Agiorgios");
    expect(screen.getByRole("navigation", { name: "Workspaces" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Sessões" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toContainElement(screen.getByTestId("terminal"));
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Pronto");
  });

  it("toggles between Marble and Nox from the keyboard-reachable button", () => {
    render(<AppShell>x</AppShell>);
    fireEvent.click(screen.getByRole("button", { name: "Tema escuro (Nox)" }));
    expect(document.documentElement).toHaveClass("dark");
    fireEvent.click(screen.getByRole("button", { name: "Tema claro (Marble)" }));
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("keeps the colonnade rail at 240px, not a rem multiple", () => {
    const source = readFileSync("src/features/shell/AppShell.tsx", "utf8");
    expect(source).toContain("grid-cols-[240px_minmax(0,1fr)]");
    expect(source).not.toMatch(/grid-cols-\[\d+rem/);
  });
});
