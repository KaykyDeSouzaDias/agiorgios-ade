import { describe, expect, it } from "vitest";
import { useModalStore } from "./modal.store";

describe("modal store", () => {
  it("opens one dialog at a time and closes it", () => {
    useModalStore.getState().open({ kind: "newWorkspace" });
    expect(useModalStore.getState().modal).toEqual({ kind: "newWorkspace" });
    useModalStore.getState().close();
    expect(useModalStore.getState().modal).toBeNull();
  });

  it("carries the workspace and an optional repo for a new session", () => {
    useModalStore.getState().open({ kind: "newSession", workspaceId: "w1", repo: "C:\\api" });
    expect(useModalStore.getState().modal).toEqual({
      kind: "newSession",
      workspaceId: "w1",
      repo: "C:\\api",
    });
    useModalStore.getState().close();
  });
});
