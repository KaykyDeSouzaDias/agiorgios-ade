import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useQueueStore } from "@/features/sessions/queue.store";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import type { Session, Workspace } from "@/lib/store";
import { WorkspaceRail } from "./WorkspaceRail";

const ws = (id: string, name: string): Workspace => ({
  id,
  name,
  slug: id,
  rule: "careful",
  presets: [],
});

const session = (
  id: string,
  workspaceId: string,
  name: string,
  status: Session["status"],
  createdAt: number,
): Session => ({
  id,
  workspaceId,
  name,
  repo: "C:\\repos\\api",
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

describe("WorkspaceRail sessions", () => {
  beforeEach(() => {
    useWorkspacesStore.setState({
      workspaces: [ws("w1", "Trabalho"), ws("w2", "Pessoal")],
      activeId: "w1",
    });
    useSessionsStore.setState({
      selectedId: null,
      sessions: [
        session("s2", "w1", "Refatoração PTY", "saved", 2),
        session("s1", "w1", "API Auth JWT", "active", 1),
        session("s3", "w2", "Blog", "active", 3),
      ],
    });
  });

  it("counts the sessions of each workspace next to its name", () => {
    render(<WorkspaceRail />);
    expect(screen.getByRole("button", { name: /^Trabalho\s*2$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Pessoal\s*1$/ })).toBeInTheDocument();
  });

  it("shows each count as a tag, filled red for the open workspace", () => {
    render(<WorkspaceRail />);
    const tag = (name: RegExp) =>
      screen.getByRole("button", { name }).querySelector("span.font-mono");
    expect(tag(/^Trabalho/)?.className).toContain("bg-primary");
    expect(tag(/^Pessoal/)?.className).not.toContain("bg-primary");
  });

  it("lists the open workspace's sessions underneath, oldest first, and only those", () => {
    render(<WorkspaceRail />);
    const group = screen.getByRole("list", { name: "Sessions of Trabalho" });
    const names = within(group)
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(names).toEqual(["API Auth JWT", "Refatoração PTY"]);
    expect(screen.queryByRole("button", { name: "Blog" })).toBeNull();
  });

  it("marks active sessions with a filled dot and saved ones with a hollow dot", () => {
    render(<WorkspaceRail />);
    const dot = (name: string) =>
      screen.getByRole("button", { name }).querySelector("[data-status]")?.className ?? "";
    expect(dot("API Auth JWT")).toContain("bg-ok");
    expect(dot("Refatoração PTY")).toContain("border-fog");
  });

  it("keeps the workspace selected while one of its sessions is open", () => {
    render(<WorkspaceRail />);
    fireEvent.click(screen.getByRole("button", { name: "API Auth JWT" }));
    expect(useSessionsStore.getState().selectedId).toBe("s1");
    expect(screen.getByRole("button", { name: "API Auth JWT" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(screen.getByRole("button", { name: /^Trabalho\s*2$/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("goes back to the workspace page when its own button is clicked", () => {
    useSessionsStore.setState({ selectedId: "s1" });
    render(<WorkspaceRail />);
    fireEvent.click(screen.getByRole("button", { name: /^Trabalho\s*2$/ }));
    expect(useSessionsStore.getState().selectedId).toBeNull();
    expect(useWorkspacesStore.getState().activeId).toBe("w1");
  });

  it("opens another workspace and shows its sessions instead", () => {
    render(<WorkspaceRail />);
    fireEvent.click(screen.getByRole("button", { name: /^Pessoal\s*1$/ }));
    expect(screen.getByRole("list", { name: "Sessions of Pessoal" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Sessions of Trabalho" })).toBeNull();
  });

  it("says so when the open workspace has no sessions", () => {
    useSessionsStore.setState({ sessions: [] });
    render(<WorkspaceRail />);
    expect(screen.getByText("No sessions yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Trabalho\s*0$/ })).toBeInTheDocument();
  });

  it("shows no session list at Home", () => {
    useWorkspacesStore.setState({ activeId: null });
    render(<WorkspaceRail />);
    expect(screen.queryByRole("list", { name: /^Sessions of/ })).toBeNull();
    expect(screen.queryByText("No sessions yet.")).toBeNull();
  });

  it("lists All (N panes) under the open workspace only while terminals run, and opens the mosaic", () => {
    const { unmount } = render(<WorkspaceRail />);
    expect(screen.queryByRole("button", { name: /Todas/ })).toBeNull();
    unmount();

    useSessionsStore.setState({
      sessions: [session("a", "w1", "API", "active", 1)],
      openTabs: ["a"],
    });
    useTerminalsStore.setState({
      bySession: {
        a: [
          { id: "a:claude", kind: "claude" },
          { id: "a:shell", kind: "shell" },
        ],
      },
    });
    render(<WorkspaceRail />);
    fireEvent.click(screen.getByRole("button", { name: "All (2 panes)" }));
    expect(useSessionsStore.getState().mosaic).toBe(true);
    expect(screen.getByRole("button", { name: "All (2 panes)" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    useTerminalsStore.setState({ bySession: {} });
    useSessionsStore.setState({ mosaic: false, openTabs: [] });
  });

  it("locks a session that is being saved so it cannot be opened", () => {
    const [active] = useSessionsStore.getState().sessions.filter((x) => x.id === "s1");
    useQueueStore.setState({
      jobs: [
        {
          kind: "save",
          id: "s1",
          session: active as Session,
          worktree: "C:/wt/s1",
          acceptIgnoredLoss: false,
          status: "running",
          seen: false,
          toast: false,
        },
      ],
    });
    render(<WorkspaceRail />);
    const link = screen.getByRole("button", { name: "API Auth JWT" });
    expect(link).toBeDisabled();
    expect(link).toHaveAttribute("title", "Being saved: locked until it finishes");
    fireEvent.click(link);
    expect(useSessionsStore.getState().selectedId).toBeNull();
    useQueueStore.setState({ jobs: [] });
  });

  it("lists a session that is still being created", () => {
    useQueueStore.setState({
      jobs: [
        {
          kind: "create",
          id: "c",
          request: {
            workspaceId: "w1",
            repo: "C:/repos/api",
            base: "main",
            branch: "feat/queued",
            mode: "new",
            name: "",
            savePreset: false,
            continueOnPullFailure: false,
            copyIgnored: [],
          },
          status: "queued",
          seen: false,
          toast: false,
        },
      ],
    });
    render(<WorkspaceRail />);
    expect(screen.getByTitle("Creating…")).toHaveTextContent("feat/queued");
    useQueueStore.setState({ jobs: [] });
  });
});
