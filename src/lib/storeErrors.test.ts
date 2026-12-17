import { describe, expect, it } from "vitest";
import type { StoreError } from "./store";
import { describeStoreError } from "./storeErrors";

describe("describeStoreError", () => {
  it.each<[StoreError, string]>([
    [{ kind: "io", message: "denied" }, "Failed to access the disk: denied"],
    [{ kind: "corrupt", message: "x", backupPath: "C:\\b" }, "kept at C:\\b"],
    [{ kind: "unsupportedVersion", found: 9, supported: 2 }, "newer version of the app (9)"],
    [{ kind: "notFound", entity: "session", id: "1" }, "Not found: session"],
    [{ kind: "validation", field: "name", message: "must not be empty" }, "Invalid value in name"],
    [{ kind: "branchTaken", sessionId: "s" }, "already has a session"],
    [{ kind: "workspaceNotEmpty", sessionCount: 2 }, "2 session(s)"],
  ])("explains %j", (error, text) => {
    expect(describeStoreError(error)).toContain(text);
  });
});
