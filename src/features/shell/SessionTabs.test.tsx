import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useJobsStore } from "@/features/terminals/jobStatus.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import type { Session } from "@/lib/store";
import { useModalStore } from "./modal.store";
import { SessionTabs } from "./SessionTabs";

const session = (
  id: string,
  workspaceId: string,
  status: Session["status"] = "active",
): Session => ({
  id,
  workspaceId,
  name: `session ${id}`,
  repo: "C:/api",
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

describe("SessionTabs", () => {
  beforeEach(() => {
    useWorkspacesStore.setState({ workspaces: [], activeId: "w1", error: null });
    useSessionsStore.setState({
      sessions: [session("a", "w1"), session("b", "w2", "saved"), session("c", "w1")],
      selectedId: null,
      openTabs: [],
    });
  });

  it("blinks the whole tab of a finished or failed job, until it is seen", () => {
    useSessionsStore.setState({ openTabs: ["a", "c"] });
    useJobsStore.setState({ byPane: {} });
    render(<SessionTabs />);
    const box = (name: RegExp) => screen.getByRole("tab", { name }).parentElement;
    act(() => {
      useJobsStore.getState().agentEvent({ pane: "a:claude", kind: "done" });
      useJobsStore.getState().agentEvent({ pane: "c:claude", kind: "failed" });
    });
    expect(box(/session a/)).toHaveClass("tab-news-done");
    expect(box(/session c/)).toHaveClass("tab-news-failed");
    act(() => useJobsStore.getState().see(() => true));
    expect(box(/session a/)).not.toHaveClass("tab-news-done");
  });

  it("shows no tab for a session the user has not opened, even in the open workspace", () => {
    render(<SessionTabs />);
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
  });

  it("keeps the opened tabs of any workspace, also while no page is selected", () => {
    useSessionsStore.setState({ openTabs: ["a", "b"], selectedId: null });
    render(<SessionTabs />);
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "session a",
      "session b",
    ]);
    expect(screen.getByRole("tab", { name: "session a" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
  });

  it("opens the tab's session and switches to its workspace", () => {
    useSessionsStore.setState({ openTabs: ["a", "b"], selectedId: "a" });
    render(<SessionTabs />);
    fireEvent.click(screen.getByRole("tab", { name: "session b" }));
    expect(useWorkspacesStore.getState().activeId).toBe("w2");
    expect(useSessionsStore.getState().selectedId).toBe("b");
  });

  it("shows All (N panes) first only while terminals run, and opens the mosaic", () => {
    const { unmount } = render(<SessionTabs />);
    expect(screen.queryByRole("tab", { name: /Todas/ })).toBeNull();
    unmount();

    useTerminalsStore.setState({
      bySession: {
        a: [
          { id: "a:claude", kind: "claude" },
          { id: "a:shell", kind: "shell" },
        ],
      },
    });
    useSessionsStore.setState({ openTabs: ["a"] });
    render(<SessionTabs />);
    expect(screen.getAllByRole("tab")[0]).toHaveTextContent("All (2 panes)");
    fireEvent.click(screen.getByRole("tab", { name: "All (2 panes)" }));
    expect(useSessionsStore.getState().mosaic).toBe(true);
    useTerminalsStore.setState({ bySession: {} });
  });

  it("closes a tab without touching the session", () => {
    useSessionsStore.setState({ openTabs: ["a"], selectedId: "a" });
    render(<SessionTabs />);
    fireEvent.click(screen.getByRole("button", { name: /^Close the session a/ }));
    expect(useSessionsStore.getState().openTabs).toEqual([]);
    expect(useSessionsStore.getState().sessions).toHaveLength(3);
  });

  it("marks active and saved sessions differently", () => {
    useSessionsStore.setState({ openTabs: ["a", "b"] });
    const { container } = render(<SessionTabs />);
    expect(
      [...container.querySelectorAll("[data-status]")].map((d) => d.getAttribute("data-status")),
    ).toEqual(["active", "saved"]);
  });

  it("draws nothing without an open tab or running terminal", () => {
    const { container } = render(<SessionTabs />);
    expect(container).toBeEmptyDOMElement();
  });

  it("opens the New session dialog from the plus at the end of the row", () => {
    useModalStore.setState({ modal: null });
    useSessionsStore.setState({ openTabs: ["a"] });
    render(<SessionTabs />);
    fireEvent.click(screen.getByRole("button", { name: "Open a new session tab" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "newSession", workspaceId: "w1" });
  });

  it("fuses the open tab with the card surface and leaves the others on the canvas", () => {
    useSessionsStore.setState({ openTabs: ["a", "c"], selectedId: "a" });
    render(<SessionTabs />);
    expect(screen.getByRole("tab", { name: "session a" }).parentElement).toHaveClass("bg-surface");
    expect(screen.getByRole("tab", { name: "session c" }).parentElement).toHaveClass("border-b");
  });
});
