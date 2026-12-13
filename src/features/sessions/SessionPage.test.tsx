import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

const api = vi.hoisted(() => ({
  worktreePath: vi.fn(),
  openInVscode: vi.fn(),
  claudeCommand: vi.fn(),
  start: vi.fn(),
}));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  worktreePath: api.worktreePath,
}));
vi.mock("@/lib/system", () => ({ openInVscode: api.openInVscode, appMemory: vi.fn() }));
vi.mock("./claudeCommand", () => ({ claudeCommand: api.claudeCommand }));
vi.mock("@/features/terminals/PaneDock", () => ({
  PaneDock: ({ panes }: { panes: { id: string; title: string }[] }) => (
    <div>
      {panes.map((pane) => (
        <section key={pane.id} aria-label={pane.title} data-pane={pane.id} />
      ))}
    </div>
  ),
}));
vi.mock("@/features/diff/DiffPanel", () => ({
  DiffPanel: ({
    worktree,
    onOpenEditor,
    error,
  }: {
    worktree: string;
    onOpenEditor: () => void;
    error: string | null;
  }) => (
    <aside aria-label="Alterações não commitadas">
      {worktree}
      <button type="button" onClick={onOpenEditor}>
        Abrir no VS Code →
      </button>
      {error && <p role="alert">{error}</p>}
    </aside>
  ),
}));

import { useModalStore } from "@/features/shell/modal.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { SessionPage } from "./SessionPage";
import { useSessionsStore } from "./sessions.store";

const session: Session = {
  id: "s1",
  workspaceId: "w1",
  name: "Rate limit",
  repo: "C:/repos/api",
  branch: "feat/rate",
  baseBranch: "main",
  status: "active",
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  createdAt: 1,
  updatedAt: 1,
};
const WT = "C:/data/wt/work/api-feat-rate";

// Radix opens its menu on pointer down, as a real click does.
async function openMenu() {
  const arrow = screen.getByRole("button", { name: "Escolher onde abrir o novo terminal" });
  fireEvent.pointerDown(arrow, { button: 0, ctrlKey: false });
  await screen.findByRole("menu");
}

describe("SessionPage", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.worktreePath.mockResolvedValue(WT);
    api.claudeCommand.mockResolvedValue("claude --session-id abc");
    useSessionsStore.setState({ sessions: [session], selectedId: "s1" });
    useTerminalsStore.setState({ bySession: {}, start: api.start });
  });

  it("shows the session, its branch and worktree, then starts Claude and a git shell there", async () => {
    render(<SessionPage session={session} />);
    expect(screen.getByRole("heading", { level: 1, name: "Rate limit" })).toBeInTheDocument();
    expect(screen.getByText("Ativa")).toBeInTheDocument();
    expect(await screen.findByText(WT, { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("⎇ feat/rate")).toBeInTheDocument();
    expect(screen.getByText("api")).toBeInTheDocument();
    await waitFor(() =>
      expect(api.start).toHaveBeenCalledWith("s1", WT, "claude --session-id abc", []),
    );
  });

  it("renders the panes of the session", async () => {
    useTerminalsStore.setState({
      bySession: {
        s1: [
          { id: "s1:claude", kind: "claude" },
          { id: "s1:shell", kind: "shell" },
        ],
      },
    });
    render(<SessionPage session={session} />);
    expect(await screen.findByRole("region", { name: "Claude Code" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Shell (Worktree)" })).toBeInTheDocument();
    await screen.findByText(WT, { selector: "span" });
    expect(api.start).not.toHaveBeenCalled(); // already running in this run of the app
  });

  it("adds an extra terminal in the worktree or in the repo folder", async () => {
    const addExtra = vi.fn();
    useTerminalsStore.setState({
      bySession: { s1: [{ id: "s1:claude", kind: "claude" }] },
      addExtra,
    });
    render(<SessionPage session={session} />);
    await screen.findByText(WT, { selector: "span" });
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Novo terminal" }));
    expect(addExtra).toHaveBeenNthCalledWith(1, "s1", WT, "worktree");
    await openMenu();
    fireEvent.click(await screen.findByRole("menuitem", { name: /Terminal no repositório/ }));
    expect(addExtra).toHaveBeenNthCalledWith(2, "s1", session.repo, "repo");
    expect(screen.queryByRole("menu")).toBeNull();
    await openMenu();
    fireEvent.click(await screen.findByRole("menuitem", { name: /Terminal na worktree/ }));
    expect(addExtra).toHaveBeenNthCalledWith(3, "s1", WT, "worktree");
  });

  it("starts on the Terminais tab and switches to Alterações and back", async () => {
    render(<SessionPage session={session} />);
    await screen.findByText(WT, { selector: "span" });
    expect(screen.queryByRole("complementary", { name: "Alterações não commitadas" })).toBeNull();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Alterações" }));
    expect(
      screen.getByRole("complementary", { name: "Alterações não commitadas" }),
    ).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("tab", { name: /^Terminais/ }));
    expect(screen.queryByRole("complementary", { name: "Alterações não commitadas" })).toBeNull();
  });

  it("opens the worktree in VS Code and explains the two ways it can fail", async () => {
    api.openInVscode.mockResolvedValueOnce(null);
    render(<SessionPage session={session} />);
    await screen.findByText(WT, { selector: "span" });
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Alterações" }));
    fireEvent.click(screen.getByRole("button", { name: "Abrir no VS Code →" }));
    await waitFor(() => expect(api.openInVscode).toHaveBeenCalledWith("s1"));
    expect(screen.queryByRole("alert")).toBeNull();

    api.openInVscode.mockRejectedValueOnce("vscode-not-found");
    fireEvent.click(screen.getByRole("button", { name: "Abrir no VS Code →" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não encontrei o VS Code");

    api.openInVscode.mockRejectedValueOnce("worktree-missing");
    fireEvent.click(screen.getByRole("button", { name: "Abrir no VS Code →" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("não existe mais"));
  });

  it("opens the save dialog from Guardar sessão", () => {
    useModalStore.setState({ modal: null });
    render(<SessionPage session={session} />);
    fireEvent.click(screen.getByRole("button", { name: "Guardar sessão" }));
    expect(useModalStore.getState().modal).toEqual({ kind: "saveSession", sessionId: "s1" });
  });

  it("shows a saved session with Resume, without terminals or diff", async () => {
    render(<SessionPage session={{ ...session, status: "saved" }} />);
    expect(screen.getByText("Guardada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retomar sessão" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar sessão" })).toBeNull();
    expect(screen.queryByRole("tablist", { name: "Visões da sessão" })).toBeNull();
    await waitFor(() => expect(api.worktreePath).toHaveBeenCalled());
    expect(api.claudeCommand).not.toHaveBeenCalled();
  });

  it("falls back to the repo path when the worktree path is unknown", async () => {
    api.worktreePath.mockRejectedValue({ kind: "notFound" });
    render(<SessionPage session={session} />);
    expect(await screen.findByText("C:/repos/api")).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Alterações não commitadas" })).toBeNull();
  });
});
