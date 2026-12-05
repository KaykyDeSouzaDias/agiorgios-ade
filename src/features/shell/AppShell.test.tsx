import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";

const win = vi.hoisted(() => ({
  minimizeWindow: vi.fn(),
  toggleMaximizeWindow: vi.fn(),
  closeWindow: vi.fn(),
}));
vi.mock("@/lib/appWindow", () => win);

describe("AppShell", () => {
  it("renders title bar, rail, work card, session strip and status bar", () => {
    render(
      <AppShell>
        <div data-testid="content" />
      </AppShell>,
    );
    expect(screen.getByRole("banner")).toHaveTextContent("Agiorgios");
    expect(screen.getByRole("navigation", { name: "Workspaces" })).toBeInTheDocument();
    expect(screen.getByRole("tablist", { name: "Sessões do workspace" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toContainElement(screen.getByTestId("content"));
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Pronto · 0 terminais · 190 MB");
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Local-first · Git manual");
  });

  it("shows the terminal count in the status bar", () => {
    render(<AppShell activeTerminals={3}>x</AppShell>);
    expect(screen.getByRole("contentinfo")).toHaveTextContent("3 terminais");
  });

  it("keeps the title bar, rail and status bar flush and only the work card rounded", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("banner")).toHaveClass("border-b", "border-edge");
    expect(screen.getByRole("banner")).not.toHaveClass("rounded-card");
    expect(screen.getByRole("navigation")).toHaveClass("border-r", "border-edge");
    expect(screen.getByRole("contentinfo")).toHaveClass("border-t", "border-edge");
    expect(screen.getByRole("main")).toHaveClass("rounded-card", "border", "border-edge");
  });

  it("gives the session strip room: a 40px-high bar with a 40px toggle", () => {
    render(<AppShell>x</AppShell>);
    const toggle = screen.getByRole("button", { name: "Minimizar ou maximizar menu lateral" });
    expect(toggle).toHaveClass("w-5");
    expect(toggle.parentElement).toHaveClass("min-h-5");
  });

  it("scrolls the work area vertically only, with the minimal scrollbar", () => {
    render(
      <AppShell>
        <div data-testid="content" />
      </AppShell>,
    );
    const area = screen.getByTestId("content").parentElement;
    expect(area).toHaveClass("scrollbar-minimal", "overflow-y-auto", "overflow-x-hidden");
    expect(screen.getByRole("tablist")).toHaveClass("scrollbar-minimal");
  });

  it("collapses and restores the rail from the strip toggle", () => {
    render(<AppShell>x</AppShell>);
    const toggle = screen.getByRole("button", { name: "Minimizar ou maximizar menu lateral" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggle);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });

  it("drives the native window from the title bar controls", () => {
    render(<AppShell>x</AppShell>);
    fireEvent.click(screen.getByRole("button", { name: "Minimizar janela" }));
    fireEvent.click(screen.getByRole("button", { name: "Maximizar janela" }));
    fireEvent.click(screen.getByRole("button", { name: "Fechar janela" }));
    expect(win.minimizeWindow).toHaveBeenCalledOnce();
    expect(win.toggleMaximizeWindow).toHaveBeenCalledOnce();
    expect(win.closeWindow).toHaveBeenCalledOnce();
  });

  it("lets the title bar drag the window", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("banner")).toHaveAttribute("data-tauri-drag-region");
  });

  it("marks Início as the current page and keeps creation disabled for now", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("button", { name: "Início" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Novo workspace" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Nova sessão" })).toBeDisabled();
    expect(screen.getByText("Nenhum workspace ainda.")).toBeInTheDocument();
  });

  it("keeps the workspace rail at 240px, not a rem multiple", () => {
    const source = readFileSync("src/features/shell/AppShell.tsx", "utf8");
    expect(source).toContain("grid-cols-[240px_minmax(0,1fr)]");
    expect(source).not.toMatch(/grid-cols-\[\d+rem/);
  });
});
