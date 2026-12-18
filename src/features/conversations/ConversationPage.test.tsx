import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ updateConversation: vi.fn(), updateSession: vi.fn() }));
vi.mock("@/lib/store", async () => ({
  ...(await vi.importActual<Record<string, unknown>>("@/lib/store")),
  ...api,
}));
const system = vi.hoisted(() => ({ claudeConversationExists: vi.fn() }));
vi.mock("@/lib/system", () => system);
const registry = vi.hoisted(() => ({ openPane: vi.fn(), closePane: vi.fn() }));
vi.mock("@/features/terminals/registry", () => registry);
vi.mock("@/features/terminals/PaneDock", () => ({
  PaneDock: ({ panes }: { panes: { id: string; title: string }[] }) => (
    <ul>
      {panes.map((p) => (
        <li key={p.id}>{p.title}</li>
      ))}
    </ul>
  ),
}));

import { useModalStore } from "@/features/shell/modal.store";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { ConversationPage } from "./ConversationPage";
import { useConversationsStore } from "./conversations.store";
import { conversation } from "./fixtures";

describe("ConversationPage", () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    registry.openPane.mockReset();
    system.claudeConversationExists.mockReset().mockResolvedValue(true);
    useTerminalsStore.setState({ bySession: {}, held: {} });
    useSessionsStore.setState({ sessions: [], selectedId: null, openTabs: [] });
    useModalStore.setState({ modal: null });
  });

  it("opens Claude Code and a shell in the folder, and keeps the new Claude id in the record", async () => {
    const chat = conversation("c1");
    useConversationsStore.setState({ conversations: [chat] });
    api.updateConversation.mockImplementation((_id: string, patch: object) =>
      Promise.resolve({ ...chat, ...patch }),
    );

    render(<ConversationPage conversation={chat} />);

    expect(screen.getByRole("heading", { name: "chat c1" })).toBeInTheDocument();
    expect(screen.getByText("C:/notes/c1")).toBeInTheDocument();
    await waitFor(() => expect(registry.openPane).toHaveBeenCalledTimes(2));
    const [claude, shell] = registry.openPane.mock.calls.map((c) => c[0] as Record<string, string>);
    expect(claude).toMatchObject({ id: "c1:claude", cwd: "C:/notes/c1" });
    expect(claude?.startup).toMatch(/^claude --session-id /);
    expect(shell).toMatchObject({ id: "c1:shell", cwd: "C:/notes/c1" });
    expect(api.updateConversation).toHaveBeenCalledWith(
      "c1",
      expect.objectContaining({
        conversations: [expect.objectContaining({ paneId: "c1:claude", kind: "claude" })],
      }),
    );
    expect(api.updateSession).not.toHaveBeenCalled();
    expect(await screen.findByText("Shell")).toBeInTheDocument();
  });

  it("resumes the conversation it already has and brings its extra terminals back in the folder", async () => {
    const chat = conversation("c1", {
      conversations: [{ paneId: "c1:claude", id: "known", kind: "claude" }],
      panes: [
        { id: "c1:claude", kind: "claude" },
        { id: "c1:shell", kind: "shell" },
        { id: "c1:extra:2", kind: "extra", place: "worktree" },
      ],
    });
    useConversationsStore.setState({ conversations: [chat] });

    render(<ConversationPage conversation={chat} />);

    await waitFor(() => expect(registry.openPane).toHaveBeenCalledTimes(3));
    const calls = registry.openPane.mock.calls.map((c) => c[0] as Record<string, string>);
    expect(calls[0]).toMatchObject({ startup: "claude --resume known" });
    expect(calls[2]).toMatchObject({ id: "c1:extra:2", cwd: "C:/notes/c1" });
  });

  it("adds a plain terminal in the folder and offers deleting the conversation", async () => {
    const chat = conversation("c1", {
      conversations: [{ paneId: "c1:claude", id: "k", kind: "claude" }],
    });
    useConversationsStore.setState({ conversations: [chat] });
    render(<ConversationPage conversation={chat} />);
    await waitFor(() => expect(registry.openPane).toHaveBeenCalledTimes(2));

    fireEvent.click(await screen.findByRole("button", { name: /New terminal/ }));
    expect(registry.openPane).toHaveBeenLastCalledWith(
      expect.objectContaining({ cwd: "C:/notes/c1" }),
    );
    expect(useTerminalsStore.getState().bySession.c1).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "Delete conversation" }));
    expect(useModalStore.getState().modal).toEqual({
      kind: "deleteConversation",
      conversationId: "c1",
    });
  });
});
