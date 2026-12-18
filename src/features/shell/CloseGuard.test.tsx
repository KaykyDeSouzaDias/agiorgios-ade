import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/store";

type Handler = (event: { preventDefault: () => void }) => void;
const win = vi.hoisted(() => ({
  handler: null as Handler | null,
  unlisten: vi.fn(),
  destroyWindow: vi.fn(),
}));
vi.mock("@/lib/appWindow", () => ({
  destroyWindow: win.destroyWindow,
  onCloseRequested: (handler: Handler) => {
    win.handler = handler;
    return Promise.resolve(win.unlisten);
  },
}));

import { useSaveQueueStore, type SaveJob } from "@/features/sessions/saveQueue.store";
import { CloseGuard } from "./CloseGuard";
import { ModalHost } from "./ModalHost";
import { useModalStore } from "./modal.store";

const job = (status: SaveJob["status"]): SaveJob => ({
  session: { id: "a", name: "A" } as Session,
  worktree: "C:/wt/a",
  acceptIgnoredLoss: false,
  status,
  seen: false,
  toast: false,
});

const request = () => {
  const preventDefault = vi.fn();
  win.handler?.({ preventDefault });
  return preventDefault;
};

describe("CloseGuard", () => {
  beforeEach(() => {
    win.handler = null;
    win.destroyWindow.mockReset();
    useModalStore.setState({ modal: null });
    useSaveQueueStore.setState({ jobs: [] });
  });

  it("lets the window close when nothing is queued", () => {
    render(<CloseGuard />);
    expect(request()).not.toHaveBeenCalled();
    expect(useModalStore.getState().modal).toBeNull();
  });

  it("holds the close and asks first while a save is waiting or running", () => {
    useSaveQueueStore.setState({ jobs: [job("saving")] });
    render(<CloseGuard />);
    expect(request()).toHaveBeenCalled();
    expect(useModalStore.getState().modal).toEqual({ kind: "quit" });
  });

  it("lets it close once the saves ended", () => {
    useSaveQueueStore.setState({ jobs: [job("done"), job("failed")] });
    render(<CloseGuard />);
    expect(request()).not.toHaveBeenCalled();
  });

  it("stops listening when unmounted", async () => {
    const { unmount } = render(<CloseGuard />);
    await Promise.resolve();
    unmount();
    expect(win.unlisten).toHaveBeenCalled();
  });

  it("the dialog says how many saves are running and quits only on confirm", () => {
    useSaveQueueStore.setState({ jobs: [job("saving")] });
    useModalStore.setState({ modal: { kind: "quit" } });
    render(<ModalHost />);
    expect(screen.getByRole("alertdialog")).toHaveTextContent("1 session save(s)");
    fireEvent.click(screen.getByRole("button", { name: "Keep waiting" }));
    expect(win.destroyWindow).not.toHaveBeenCalled();
    expect(useModalStore.getState().modal).toBeNull();

    act(() => useModalStore.setState({ modal: { kind: "quit" } }));
    fireEvent.click(screen.getByRole("button", { name: "Quit anyway" }));
    expect(win.destroyWindow).toHaveBeenCalledOnce();
  });
});
