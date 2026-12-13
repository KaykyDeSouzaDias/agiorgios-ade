import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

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

import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { MosaicPage } from "./MosaicPage";
import { mosaicPanes, RECOMMENDED_PANES } from "./mosaicPanes";

const session = (id: string, createdAt: number, status: Session["status"] = "active"): Session => ({
  id,
  workspaceId: id === "b" ? "w2" : "w1",
  name: `sessão ${id}`,
  repo: "C:/api",
  branch: `feat/${id}`,
  baseBranch: "main",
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
      screen.getByRole("heading", { level: 1, name: "Todas — Mosaico de terminais" }),
    ).toBeInTheDocument();
    expect(screen.getByText("4 / 10 panes recomendados")).toBeInTheDocument();
    expect(
      await screen.findByRole("region", { name: "sessão a · Claude Code" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "sessão b · Shell (Worktree)" })).toBeInTheDocument();
    expect(screen.getAllByText("⎇ feat/a")).toHaveLength(2);
  });

  it("drops the terminals of a closed tab from the mosaic", () => {
    useSessionsStore.setState({ openTabs: ["b", "d"] });
    render(<MosaicPage />);
    expect(screen.getByText("2 / 10 panes recomendados")).toBeInTheDocument();
  });

  it("tells how many active sessions have no terminal open yet", () => {
    render(<MosaicPage />);
    expect(
      screen.getByText(/1 sessão\(ões\) ativa\(s\) ainda sem terminais abertos/),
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
    expect(screen.getByText("12 / 10 panes recomendados")).toHaveClass("text-warn");
  });

  it("opens a pane's session in its workspace", async () => {
    render(<MosaicPage />);
    fireEvent.click((await screen.findAllByRole("button", { name: "⎇ feat/b" }))[0] as HTMLElement);
    expect(useWorkspacesStore.getState().activeId).toBe("w2");
    expect(useSessionsStore.getState()).toMatchObject({ selectedId: "b", mosaic: false });
  });
});
