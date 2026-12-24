import { beforeEach, describe, expect, it, vi } from "vitest";

const plugin = vi.hoisted(() => ({
  isPermissionGranted: vi.fn(),
  requestPermission: vi.fn(),
  sendNotification: vi.fn(),
}));
vi.mock("@tauri-apps/plugin-notification", () => plugin);

import { notify } from "./notify";

describe("notify", () => {
  beforeEach(() => Object.values(plugin).forEach((mock) => mock.mockReset()));

  it("sends once the permission is there, asking for it when needed", async () => {
    plugin.isPermissionGranted.mockResolvedValue(false);
    plugin.requestPermission.mockResolvedValue("granted");
    await notify("t", "b");
    expect(plugin.sendNotification).toHaveBeenCalledWith({ title: "t", body: "b" });
  });

  it("stays quiet when refused or unavailable", async () => {
    plugin.isPermissionGranted.mockResolvedValue(false);
    plugin.requestPermission.mockResolvedValue("denied");
    await notify("t", "b");
    plugin.isPermissionGranted.mockRejectedValue(new Error("no"));
    await notify("t", "b");
    expect(plugin.sendNotification).not.toHaveBeenCalled();
  });
});
