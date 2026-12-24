import { describe, expect, it, vi } from "vitest";

const event = vi.hoisted(() => ({ listen: vi.fn() }));
vi.mock("@tauri-apps/api/event", () => event);

import { onAgentEvent } from "./jobs";

describe("onAgentEvent", () => {
  it("passes on the payload of the backend event", async () => {
    const handler = vi.fn();
    event.listen.mockImplementation((_name: string, cb: (e: { payload: unknown }) => void) => {
      cb({ payload: { pane: "s:claude", kind: "done" } });
      return Promise.resolve(() => undefined);
    });
    await onAgentEvent(handler);
    expect(event.listen).toHaveBeenCalledWith("agent-event", expect.any(Function));
    expect(handler).toHaveBeenCalledWith({ pane: "s:claude", kind: "done" });
  });
});
