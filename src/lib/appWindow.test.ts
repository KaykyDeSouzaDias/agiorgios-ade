import { beforeEach, describe, expect, it, vi } from "vitest";

const win = {
  minimize: vi.fn(),
  toggleMaximize: vi.fn(),
  close: vi.fn(),
  destroy: vi.fn(),
  onCloseRequested: vi.fn(),
};
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => win }));

import {
  closeWindow,
  destroyWindow,
  minimizeWindow,
  onCloseRequested,
  toggleMaximizeWindow,
} from "./appWindow";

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

  it("can destroy the window and hook the close request", () => {
    const handler = vi.fn();
    void destroyWindow();
    void onCloseRequested(handler);
    expect(win.destroy).toHaveBeenCalledOnce();
    expect(win.onCloseRequested).toHaveBeenCalledWith(handler);
  });
});
