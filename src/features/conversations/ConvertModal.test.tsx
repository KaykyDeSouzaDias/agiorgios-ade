import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ConvertPreview } from "@/lib/conversationConvert";
import type { Session, Workspace } from "@/lib/store";

const api = vi.hoisted(() => ({
  conversationConvertPreview: vi.fn(),
  previewWorktree: vi.fn(),
  convertConversationFlow: vi.fn(),
}));
vi.mock("@/lib/conversationConvert", () => ({
  conversationConvertPreview: api.conversationConvertPreview,
}));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  previewWorktree: api.previewWorktree,
}));
vi.mock("./convert", () => ({ convertConversationFlow: api.convertConversationFlow }));

import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { ConvertModal } from "./ConvertModal";
import { conversation } from "./fixtures";

const workspace: Workspace = { id: "w1", name: "Work", slug: "work", rule: "careful", presets: [] };
const preview: ConvertPreview = {
  repo: "C:/notes/c1",
  subdir: "",
  current: "main",
  hasCommits: true,
  branches: ["develop", "main"],
  ignored: [],
};

// Radix measures a switch that sits inside a form; jsdom has no ResizeObserver.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

/** `null` stands for a folder that is no longer inside a repository. */
function setUp(found: ConvertPreview | null = preview) {
  api.conversationConvertPreview.mockImplementation(() =>
    found === null
      ? Promise.reject(Object.assign(new Error("not a repository"), { kind: "notARepository" }))
      : Promise.resolve(found),
  );
  const onClose = vi.fn();
  render(<ConvertModal conversation={conversation("c1")} onClose={onClose} />);
  return onClose;
}

const typeBranch = (value: string) =>
  fireEvent.change(screen.getByLabelText("Branch name"), { target: { value } });

describe("ConvertModal", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.previewWorktree.mockResolvedValue("C:\\data\\wt\\work\\c1-feat-x");
    api.convertConversationFlow.mockResolvedValue({ ok: true, session: {} as Session });
    useWorkspacesStore.setState({ workspaces: [workspace], activeId: "w1", error: null });
    useSessionsStore.setState({ sessions: [], selectedId: null, openTabs: [] });
  });

  it("asks the backend about the conversation by id and defaults the base to the current branch", async () => {
    setUp();
    await waitFor(() => expect(screen.getByLabelText("Base branch")).toHaveTextContent("main"));
    expect(api.conversationConvertPreview).toHaveBeenCalledWith("c1");
    expect(screen.getByText(/The whole repository moves: C:\/notes\/c1\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Move to a session" })).toBeDisabled();
  });

  it("moves the conversation with the chosen workspace, base, branch and name", async () => {
    const onClose = setUp();
    await waitFor(() => expect(screen.getByLabelText("Base branch")).toHaveTextContent("main"));
    typeBranch("feat/x");
    fireEvent.change(screen.getByLabelText("Session name (optional)"), {
      target: { value: "Rate limit" },
    });
    expect(await screen.findByText(/c1-feat-x/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Move to a session" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.convertConversationFlow).toHaveBeenCalledWith({
      conversation: conversation("c1"),
      workspace,
      base: "main",
      branch: "feat/x",
      name: "Rate limit",
      createInitialCommit: false,
    });
  });

  it("refuses a branch that already exists", async () => {
    setUp();
    await waitFor(() => expect(screen.getByLabelText("Base branch")).toHaveTextContent("main"));
    typeBranch("develop");
    expect(screen.getByRole("alert")).toHaveTextContent(/already exists/);
    expect(screen.getByRole("button", { name: "Move to a session" })).toBeDisabled();
  });

  it("needs the user's consent for an empty initial commit when the repository has none", async () => {
    setUp({ ...preview, hasCommits: false, branches: [] });
    const consent = await screen.findByRole("switch", {
      name: /Create an empty initial commit on main/,
    });
    typeBranch("feat/x");
    const submit = screen.getByRole("button", { name: "Move to a session" });
    expect(submit).toBeDisabled();

    fireEvent.click(consent);
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    await waitFor(() => expect(api.convertConversationFlow).toHaveBeenCalled());
    expect(api.convertConversationFlow).toHaveBeenCalledWith(
      expect.objectContaining({ base: "main", createInitialCommit: true }),
    );
  });

  it("lists the git-ignored files that stay in the folder", async () => {
    setUp({ ...preview, ignored: [".env", "node_modules/"], subdir: "docs" });
    expect(
      await screen.findByText(/stay in the original folder: \.env, node_modules\//),
    ).toBeInTheDocument();
    expect(screen.getByText(/The terminals open in docs again\./)).toBeInTheDocument();
  });

  it("shows the reason when the folder is no longer a repository", async () => {
    setUp(null);
    expect(await screen.findByRole("alert")).toHaveTextContent(/no longer inside a git repository/);
    expect(screen.getByRole("button", { name: "Move to a session" })).toBeDisabled();
  });

  it("needs a workspace to put the session in", async () => {
    useWorkspacesStore.setState({ workspaces: [], activeId: null });
    setUp();
    expect(await screen.findByText(/Create a workspace first/)).toBeInTheDocument();
  });

  it("keeps the dialog open with the reason when the move fails", async () => {
    api.convertConversationFlow.mockResolvedValue({ ok: false, message: "Git failed: boom" });
    const onClose = setUp();
    await waitFor(() => expect(screen.getByLabelText("Base branch")).toHaveTextContent("main"));
    typeBranch("feat/x");
    fireEvent.click(screen.getByRole("button", { name: "Move to a session" }));
    expect(await screen.findByText("Git failed: boom")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says where the changes are when they could not be applied, then closes", async () => {
    api.convertConversationFlow.mockResolvedValue({
      ok: true,
      session: {} as Session,
      warning: "They are safe in the git stash “x”.",
    });
    const onClose = setUp();
    await waitFor(() => expect(screen.getByLabelText("Base branch")).toHaveTextContent("main"));
    typeBranch("feat/x");
    fireEvent.click(screen.getByRole("button", { name: "Move to a session" }));

    expect(await screen.findByText(/safe in the git stash “x”/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });
});
