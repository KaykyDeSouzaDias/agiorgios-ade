import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useModalStore } from "@/features/shell/modal.store";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import type { Session, Workspace } from "@/lib/store";
import { setLocale } from "@/lib/i18n";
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
  subdir: "",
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
    expect(screen.getByText("Careful")).toBeInTheDocument();
    expect(screen.getByText("0 open sessions")).toBeInTheDocument();
    expect(screen.getByText(/No active session in this workspace right now/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New session" })).toBeEnabled();
  });

  it("opens the edit dialog from the Edit workspace button in the header", () => {
    render(<WorkspaceHome workspace={workspace} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit workspace" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "editWorkspace", id: "w1" });
  });

  it("opens the New session dialog from the header and from a repo card", () => {
    render(<WorkspaceHome workspace={workspace} />);
    fireEvent.click(screen.getByRole("button", { name: "New session" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "newSession", workspaceId: "w1" });
    fireEvent.click(screen.getAllByRole("button", { name: "Open session →" })[1] as HTMLElement);
    expect(useModalStore.getState().modal).toEqual({
      kind: "newSession",
      workspaceId: "w1",
      repo: "C:\\repos\\agiorgios-desktop",
    });
  });

  it("counts real sessions, singular and plural", () => {
    useSessionsStore.setState({ sessions: [session("a", "active")] });
    const { unmount } = render(<WorkspaceHome workspace={workspace} />);
    expect(screen.getByText("1 open session")).toBeInTheDocument();
    expect(screen.getByText("1 active · 0 saved in this workspace.")).toBeInTheDocument();
    unmount();

    useSessionsStore.setState({
      sessions: [session("a", "active"), session("b", "active"), session("c", "saved")],
    });
    render(<WorkspaceHome workspace={workspace} />);
    expect(screen.getByText("2 open sessions")).toBeInTheDocument();
    expect(screen.getByText("2 active · 1 saved in this workspace.")).toBeInTheDocument();
  });

  it("shows a dash on the numbers still loading, and zeros with no session", () => {
    render(<WorkspaceHome workspace={workspace} />);
    expect(screen.getByText("Finished sessions")).toBeInTheDocument();
    expect(screen.getByText("Time in agents (7d)")).toBeInTheDocument();
    expect(screen.getByText("0 MB")).toBeInTheDocument();
    // Time in agents, waiting for you and the tokens.
    expect(screen.getAllByText("—")).toHaveLength(3);
    expect(screen.getByText("Saved in the last 30 days · 0 active · 0 saved")).toBeInTheDocument();
  });

  it("does not claim a disk size while a worktree is active", () => {
    useSessionsStore.setState({ sessions: [session("a", "active")] });
    render(<WorkspaceHome workspace={workspace} />);
    expect(screen.queryByText("0 MB")).toBeNull();
  });

  it("draws the activity chart without invented numbers", () => {
    render(<WorkspaceHome workspace={workspace} />);
    expect(
      screen.getByRole("img", { name: "Bar chart with the sessions of the last 7 days" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("Peak of parallel sessions: —")).toBeInTheDocument();
    expect(screen.getByText("Local commits this week: —")).toBeInTheDocument();
  });

  it("lists the repositories with their preparation script and the workspace rule", () => {
    render(<WorkspaceHome workspace={workspace} />);
    expect(screen.getByText("2 presets")).toBeInTheDocument();
    expect(screen.getByText("C:\\repos\\agiorgios-api")).toBeInTheDocument();
    expect(screen.getByText("Script: cargo fetch")).toBeInTheDocument();
    expect(screen.getByText("No preparation command")).toBeInTheDocument();
    expect(screen.getByText("Rule: agents do not push or open PRs")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Open session →" })).toHaveLength(2);
  });

  it("states the free rule and an empty repository list", () => {
    render(<WorkspaceHome workspace={{ ...workspace, rule: "free", presets: [] }} />);
    expect(screen.getByText("Rule: agents may push and open PRs")).toBeInTheDocument();
    expect(screen.getByText("No repositories registered.")).toBeInTheDocument();
  });

  it("opens the edit dialog from Configure", () => {
    render(<WorkspaceHome workspace={workspace} />);
    fireEvent.click(screen.getByRole("button", { name: "Configure" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "editWorkspace", id: "w1" });
  });
});

describe("lastDayLabels", () => {
  it("gives seven labels ending with Today, counting back from the given day", () => {
    const labels = lastDayLabels(new Date(2026, 11, 5)); // Saturday
    expect(labels).toEqual(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Today"]);
  });

  it("follows the active language", () => {
    setLocale("pt-BR");
    try {
      expect(lastDayLabels(new Date(2026, 11, 5)).slice(0, 2)).toEqual(["Dom", "Seg"]);
    } finally {
      setLocale("en");
    }
  });
});
