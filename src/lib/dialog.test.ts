import { beforeEach, describe, expect, it, vi } from "vitest";

const plugin = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => plugin);

import { pickFolder } from "./dialog";

describe("pickFolder", () => {
  beforeEach(() => plugin.open.mockReset());

  it("asks for a single directory and returns it", async () => {
    plugin.open.mockResolvedValue("C:\\repos\\api");
    await expect(pickFolder("Escolher")).resolves.toBe("C:\\repos\\api");
    expect(plugin.open).toHaveBeenCalledWith({
      directory: true,
      multiple: false,
      title: "Escolher",
    });
  });

  it("returns null when the user cancels", async () => {
    plugin.open.mockResolvedValue(null);
    await expect(pickFolder()).resolves.toBeNull();
  });
});
