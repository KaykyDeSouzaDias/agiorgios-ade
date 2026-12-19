import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Conversation, Session } from "@/lib/store";

vi.mock("@/features/terminals/registry", () => ({
  openPane: vi.fn(),
  closePane: vi.fn(),
  attachPane: vi.fn(() => () => undefined),
}));
vi.mock("@/features/terminals/PaneDock", () => ({
  PaneDock: ({
    panes,
    onOpenPane,
  }: {
    panes: { id: string; title: string; subtitle: string }[];
    onOpenPane: (id: string) => void;
  }) => (
    <div>
      {panes.map((pane) => (
        <section key={pane.id} aria-label={pane.title}>
          <button type="button" onClick={() => onOpenPane(pane.id)}>
            {pane.subtitle}
          </button>
        </section>
      ))}
    </div>
  ),
}));

import { useConversationsStore } from "@/features/conversations/conversations.store";
import { conversation } from "@/features/conversations/fixtures";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { MosaicPage } from "./MosaicPage";
import { mosaicPanes, RECOMMENDED_PANES } from "./mosaicPanes";

const session = (id: string, createdAt: number, status: Session["status"] = "active"): Session => ({
  id,
  workspaceId: id === "b" ? "w2" : "w1",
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
  createdAt,
  updatedAt: createdAt,
});

const panes = (id: string) => [
  { id: `${id}:claude`, kind: "claude" as const },
  { id: `${id}:shell`, kind: "shell" as const },
];

describe("mosaicPanes", () => {
  it("leaves out the terminals of a session whose tab is closed", () => {
    const sessions = [session("a", 1), session("b", 2)];
    const result = mosaicPanes(sessions, { a: panes("a"), b: panes("b") }, ["b"]);
    expect(result.map((p) => p.pane.id)).toEqual(["b:claude", "b:shell"]);
    expect(mosaicPanes(sessions, { a: panes("a"), b: panes("b") }, [])).toEqual([]);
  });

  it("lists the running panes of active sessions, oldest session first", () => {
    const sessions = [session("b", 2), session("a", 1), session("c", 3, "saved")];
    const result = mosaicPanes(sessions, { a: panes("a"), b: panes("b"), c: panes("c") }, [
      "a",
      "b",
      "c",
    ]);
    expect(result.map((p) => p.pane.id)).toEqual(["a:claude", "a:shell", "b:claude", "b:shell"]);
  });

  it("skips sessions whose terminals never started", () => {
    expect(mosaicPanes([session("a", 1)], {}, ["a"])).toEqual([]);
  });
});

describe("mosaicPanes with conversations", () => {
  const chat = (id: string, createdAt: number): Conversation =>
    conversation(id, { createdAt, folder: `C:/notes/${id}` });

  it("lists the terminals of open conversations next to the sessions', oldest owner first", () => {
    const result = mosaicPanes(
      [session("a", 2)],
      { a: panes("a"), c1: panes("c1") },
      ["a", "c1"],
      [chat("c1", 1)],
    );
    expect(result.map((p) => [p.owner.kind, p.pane.id])).toEqual([
      ["conversation", "c1:claude"],
      ["conversation", "c1:shell"],
      ["session", "a:claude"],
      ["session", "a:shell"],
    ]);
    expect(result[0]?.owner).toMatchObject({ subtitle: "C:/notes/c1", workspaceId: null });
  });

  it("leaves out a conversation whose tab is closed", () => {
    expect(mosaicPanes([], { c1: panes("c1") }, [], [chat("c1", 1)])).toEqual([]);
  });
});

describe("MosaicPage", () => {
  beforeEach(() => {
    useWorkspacesStore.setState({ workspaces: [], activeId: "w1", error: null });
    useSessionsStore.setState({
      sessions: [session("a", 1), session("b", 2), session("d", 3)],
      selectedId: null,
      openTabs: ["a", "b", "d"],
      mosaic: true,
    });
    useTerminalsStore.setState({ bySession: { a: panes("a"), b: panes("b") } });
  });

  it("shows a panel per running terminal with its session, kind and branch", async () => {
    render(<MosaicPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "All — Terminal mosaic" }),
    ).toBeInTheDocument();
    expect(screen.getByText("4 / 10 recommended panes")).toBeInTheDocument();
    expect(
      await screen.findByRole("region", { name: "session a · Claude Code" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "session b · Shell (Worktree)" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("⎇ feat/a")).toHaveLength(2);
  });

  it("drops the terminals of a closed tab from the mosaic", () => {
    useSessionsStore.setState({ openTabs: ["b", "d"] });
    render(<MosaicPage />);
    expect(screen.getByText("2 / 10 recommended panes")).toBeInTheDocument();
  });

  it("tells how many active sessions have no terminal open yet", () => {
    render(<MosaicPage />);
    expect(
      screen.getByText(/1 active session\(s\) with no terminals open yet/),
    ).toBeInTheDocument();
  });

  it("warns when there are more panes than recommended", () => {
    const many = Array.from({ length: RECOMMENDED_PANES / 2 + 1 }, (_, i) => `s${i}`);
    useSessionsStore.setState({
      sessions: many.map((id, i) => session(id, i)),
      openTabs: many,
    });
    useTerminalsStore.setState({
      bySession: Object.fromEntries(many.map((id) => [id, panes(id)])),
    });
    render(<MosaicPage />);
    expect(screen.getByText("12 / 10 recommended panes")).toHaveClass("text-warn");
  });

  it("opens a pane's session in its workspace", async () => {
    render(<MosaicPage />);
    fireEvent.click((await screen.findAllByRole("button", { name: "⎇ feat/b" }))[0] as HTMLElement);
    expect(useWorkspacesStore.getState().activeId).toBe("w2");
    expect(useSessionsStore.getState()).toMatchObject({ selectedId: "b", mosaic: false });
  });
});

describe("MosaicPage with a conversation", () => {
  beforeEach(() => {
    useWorkspacesStore.setState({ workspaces: [], activeId: "w1", error: null });
    useSessionsStore.setState({
      sessions: [session("a", 2)],
      selectedId: null,
      openTabs: ["a", "c1", "c2"],
      mosaic: true,
    });
    useConversationsStore.setState({
      conversations: [conversation("c1", { createdAt: 1 }), conversation("c2", { createdAt: 3 })],
    });
    useTerminalsStore.setState({ bySession: { a: panes("a"), c1: panes("c1") } });
  });

  it("shows its Claude and shell, titled by the conversation and with its folder", async () => {
    render(<MosaicPage />);
    expect(screen.getByText("4 / 10 recommended panes")).toBeInTheDocument();
    expect(
      await screen.findByRole("region", { name: "chat c1 · Claude Code" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "chat c1 · Shell" })).toBeInTheDocument();
    expect(screen.getAllByText("C:/notes/c1")).toHaveLength(2);
  });

  it("counts a conversation whose terminals never started with the idle ones", () => {
    render(<MosaicPage />);
    expect(
      screen.getByText(/1 active session\(s\) with no terminals open yet/),
    ).toBeInTheDocument();
  });

  it("opens the conversation without touching the active workspace", async () => {
    render(<MosaicPage />);
    fireEvent.click(
      (await screen.findAllByRole("button", { name: "C:/notes/c1" }))[0] as HTMLElement,
    );
    expect(useWorkspacesStore.getState().activeId).toBe("w1");
    expect(useSessionsStore.getState()).toMatchObject({ selectedId: "c1", mosaic: false });
  });
});
