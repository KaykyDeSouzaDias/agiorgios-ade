import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { AppShell } from "./AppShell";
import { PageHeader } from "./PageHeader";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";

const win = vi.hoisted(() => ({
  minimizeWindow: vi.fn(),
  toggleMaximizeWindow: vi.fn(),
  closeWindow: vi.fn(),
}));
vi.mock("@/lib/appWindow", () => win);
const system = vi.hoisted(() => ({ appMemory: vi.fn() }));
vi.mock("@/lib/system", () => system);

describe("AppShell", () => {
  beforeEach(() => {
    system.appMemory.mockReset().mockResolvedValue(0);
  });

  it("renders title bar, rail, work card and status bar, with no tab row until a session is open", () => {
    render(
      <AppShell>
        <div data-testid="content" />
      </AppShell>,
    );
    expect(screen.getByRole("banner")).toHaveTextContent("Agiorgios");
    expect(screen.getByRole("navigation", { name: "Workspaces" })).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByRole("main")).toContainElement(screen.getByTestId("content"));
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Ready · 0 terminals · —");
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Local-first · Manual git");
  });

  it("shows the terminal count and the measured memory in the status bar", async () => {
    system.appMemory.mockResolvedValue(190 * 1_048_576);
    useTerminalsStore.setState({
      bySession: {
        a: [
          { id: "a:claude", kind: "claude" },
          { id: "a:shell", kind: "shell" },
        ],
        b: [{ id: "b:shell", kind: "shell" }],
      },
    });
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("contentinfo")).toHaveTextContent("3 terminals");
    expect(await screen.findByText(/190 MB/)).toBeInTheDocument();
    useTerminalsStore.setState({ bySession: {} });
  });

  it("shows no memory figure when the measurement fails", async () => {
    system.appMemory.mockRejectedValue("x");
    render(<AppShell>x</AppShell>);
    await waitFor(() => expect(system.appMemory).toHaveBeenCalled());
    expect(screen.getByRole("contentinfo")).toHaveTextContent("· —");
  });

  it("lays the title bar, rail and status bar on the canvas with no borders, and only the work card rounded", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("banner")).toHaveClass("bg-canvas");
    expect(screen.getByRole("banner")).not.toHaveClass("border-b", "rounded-card");
    expect(screen.getByRole("navigation")).toHaveClass("bg-canvas");
    expect(screen.getByRole("navigation")).not.toHaveClass("border-r");
    expect(screen.getByRole("contentinfo")).toHaveClass("bg-canvas");
    expect(screen.getByRole("contentinfo")).not.toHaveClass("border-t");
    expect(screen.getByRole("main")).toHaveClass(
      "bg-surface",
      "rounded-card",
      "border",
      "border-edge",
    );
  });

  it("scrolls the work area vertically only, with the minimal scrollbar", () => {
    render(
      <AppShell>
        <div data-testid="content" />
      </AppShell>,
    );
    const area = screen.getByTestId("content").parentElement;
    expect(area).toHaveClass("scrollbar-minimal", "overflow-y-auto", "overflow-x-hidden");
  });

  it("draws the session tabs on top of the card only while a session is open", () => {
    useWorkspacesStore.setState({ workspaces: [], activeId: null, error: null });
    useSessionsStore.setState({
      sessions: [
        {
          id: "a",
          workspaceId: "w1",
          name: "session a",
          repo: "C:/api",
          branch: "feat/a",
          baseBranch: "main",
          subdir: "",
          status: "active",
          conversations: [],
          panes: [],
          layout: "",
          notes: "",
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      openTabs: ["a"],
      selectedId: "a",
    });
    render(<AppShell>x</AppShell>);
    const tabs = screen.getByRole("tablist", { name: "Workspace sessions" });
    expect(tabs).toHaveClass("scrollbar-minimal", "bg-canvas");
    expect(screen.getByRole("main").firstElementChild).toBe(tabs.parentElement);
    useSessionsStore.setState({ sessions: [], openTabs: [], selectedId: null });
  });

  it("collapses the rail to an icon column and restores it from the page header chevron", () => {
    render(
      <AppShell>
        <PageHeader title="Página" />
      </AppShell>,
    );
    const toggle = screen.getByRole("button", { name: "Collapse or expand the side menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("navigation")).toBeInTheDocument();
    expect(screen.queryByText("Workspaces")).toBeNull();
    expect(screen.getByRole("button", { name: "Home" })).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(screen.getByText("Workspaces")).toBeInTheDocument();
  });

  it("drives the native window from the title bar controls", () => {
    render(<AppShell>x</AppShell>);
    fireEvent.click(screen.getByRole("button", { name: "Minimize window" }));
    fireEvent.click(screen.getByRole("button", { name: "Maximize window" }));
    fireEvent.click(screen.getByRole("button", { name: "Close window" }));
    expect(win.minimizeWindow).toHaveBeenCalledOnce();
    expect(win.toggleMaximizeWindow).toHaveBeenCalledOnce();
    expect(win.closeWindow).toHaveBeenCalledOnce();
  });

  it("lets the title bar drag the window", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("banner")).toHaveAttribute("data-tauri-drag-region");
  });

  it("marks Home as the current page while no workspace is open", () => {
    render(<AppShell>x</AppShell>);
    expect(screen.getByRole("button", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "New workspace" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "New session" })).toBeDisabled();
    expect(screen.getByText("No workspaces yet.")).toBeInTheDocument();
  });

  it("keeps the rail at 224px open and 56px collapsed, not a rem multiple", () => {
    const source = readFileSync("src/features/shell/AppShell.tsx", "utf8");
    expect(source).toContain("grid-cols-[224px_minmax(0,1fr)]");
    expect(source).toContain("grid-cols-[56px_minmax(0,1fr)]");
    expect(source).not.toMatch(/grid-cols-\[\d+rem/);
  });
});
