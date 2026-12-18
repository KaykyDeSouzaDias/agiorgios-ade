import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ startConversation: vi.fn() }));
vi.mock("@/features/conversations/lifecycle", () => api);

import { useConversationsStore } from "@/features/conversations/conversations.store";
import { conversation } from "@/features/conversations/fixtures";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { ConversationLinks } from "./ConversationLinks";
import { SessionTabs } from "./SessionTabs";

describe("ConversationLinks", () => {
  beforeEach(() => {
    api.startConversation.mockReset();
    useConversationsStore.setState({ conversations: [] });
    useSessionsStore.setState({ sessions: [], selectedId: null, openTabs: [], mosaic: false });
  });

  it("says there are none, outside any workspace", () => {
    render(<ConversationLinks collapsed={false} />);
    expect(screen.getByRole("heading", { name: "Conversations" })).toBeInTheDocument();
    expect(screen.getByText("No conversations yet.")).toBeInTheDocument();
  });

  it("lists the conversations and opens one in a tab", () => {
    useConversationsStore.setState({ conversations: [conversation("a"), conversation("b")] });
    render(
      <>
        <ConversationLinks collapsed={false} />
        <SessionTabs />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "chat b" }));
    expect(useSessionsStore.getState()).toMatchObject({ selectedId: "b", openTabs: ["b"] });
    expect(screen.getByRole("tab", { name: "chat b" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "chat b" })).toHaveAttribute("aria-current", "true");
  });

  it("closing the tab leaves the conversation in the rail", () => {
    useConversationsStore.setState({ conversations: [conversation("a")] });
    useSessionsStore.setState({ selectedId: "a", openTabs: ["a"] });
    render(
      <>
        <ConversationLinks collapsed={false} />
        <SessionTabs />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Close the chat a tab" }));
    expect(useSessionsStore.getState().openTabs).toEqual([]);
    expect(screen.getByRole("button", { name: "chat a" })).toBeInTheDocument();
  });

  it("asks for a folder from the +, and shows why one was refused", async () => {
    api.startConversation.mockResolvedValue({ ok: false, message: "not an existing folder" });
    render(<ConversationLinks collapsed={false} />);
    fireEvent.click(screen.getByRole("button", { name: "New conversation" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("not an existing folder");

    api.startConversation.mockResolvedValue({ ok: false, cancelled: true, message: "" });
    fireEvent.click(screen.getByRole("button", { name: "New conversation" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("folded, only the + stays", () => {
    useConversationsStore.setState({ conversations: [conversation("a")] });
    render(<ConversationLinks collapsed />);
    expect(screen.getByRole("button", { name: "New conversation" })).toBeInTheDocument();
    expect(screen.queryByText("chat a")).toBeNull();
  });
});
