import { beforeEach, describe, expect, it, vi } from "vitest";

const plugin = vi.hoisted(() => ({ check: vi.fn() }));
vi.mock("@tauri-apps/plugin-updater", () => plugin);

import { checkForUpdate } from "./updater";

describe("checkForUpdate", () => {
  beforeEach(() => {
    plugin.check.mockReset();
  });

  it("resolves to null when the app is up to date", async () => {
    plugin.check.mockResolvedValue(null);
    await expect(checkForUpdate()).resolves.toBeNull();
  });

  it("exposes the version, the notes and an install that downloads the update", async () => {
    const downloadAndInstall = vi.fn().mockResolvedValue(undefined);
    plugin.check.mockResolvedValue({ version: "0.2.0", body: "Fixes", downloadAndInstall });
    const update = await checkForUpdate();
    expect(update).toMatchObject({ version: "0.2.0", notes: "Fixes" });
    await update?.install();
    expect(downloadAndInstall).toHaveBeenCalledOnce();
  });

  it("uses null notes when the release has none", async () => {
    plugin.check.mockResolvedValue({ version: "0.2.0", downloadAndInstall: vi.fn() });
    expect((await checkForUpdate())?.notes).toBeNull();
  });

  it("lets a failed check reject", async () => {
    plugin.check.mockImplementation(() => Promise.reject(new Error("offline")));
    await expect(checkForUpdate()).rejects.toThrow("offline");
  });
});
