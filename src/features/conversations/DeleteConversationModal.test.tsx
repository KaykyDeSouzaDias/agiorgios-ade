import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ deleteConversationFlow: vi.fn() }));
vi.mock("./lifecycle", () => api);

import { DeleteConversationModal } from "./DeleteConversationModal";
import { conversation } from "./fixtures";

describe("DeleteConversationModal", () => {
  beforeEach(() => api.deleteConversationFlow.mockReset());

  it("is an alert that says the folder stays, and deletes on confirm", async () => {
    api.deleteConversationFlow.mockResolvedValue({ ok: true });
    const onClose = vi.fn();
    const chat = conversation("c1");
    render(<DeleteConversationModal conversation={chat} onClose={onClose} />);
    expect(screen.getByRole("alertdialog", { name: "Delete “chat c1”?" })).toBeInTheDocument();
    expect(screen.getByText("C:/notes/c1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete conversation" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.deleteConversationFlow).toHaveBeenCalledWith(chat);
  });

  it("stays open and says why when it fails", async () => {
    api.deleteConversationFlow.mockResolvedValue({ ok: false, message: "disco cheio" });
    const onClose = vi.fn();
    render(<DeleteConversationModal conversation={conversation("c1")} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete conversation" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("disco cheio");
    expect(onClose).not.toHaveBeenCalled();
  });
});
