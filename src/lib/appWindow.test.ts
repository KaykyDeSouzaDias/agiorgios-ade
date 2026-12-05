import { beforeEach, describe, expect, it, vi } from "vitest";

const win = {
  minimize: vi.fn(),
  toggleMaximize: vi.fn(),
  close: vi.fn(),
};
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => win }));

import { closeWindow, minimizeWindow, toggleMaximizeWindow } from "./appWindow";

describe("appWindow", () => {
  beforeEach(() => vi.clearAllMocks());

  it("forwards each action to the current native window", () => {
    void minimizeWindow();
    void toggleMaximizeWindow();
    void closeWindow();
    expect(win.minimize).toHaveBeenCalledOnce();
    expect(win.toggleMaximize).toHaveBeenCalledOnce();
    expect(win.close).toHaveBeenCalledOnce();
  });
});
