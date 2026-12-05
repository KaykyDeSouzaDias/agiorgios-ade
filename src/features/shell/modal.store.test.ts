import { describe, expect, it } from "vitest";
import { useModalStore } from "./modal.store";

describe("modal store", () => {
  it("opens one dialog at a time and closes it", () => {
    useModalStore.getState().open({ kind: "newWorkspace" });
    expect(useModalStore.getState().modal).toEqual({ kind: "newWorkspace" });
    useModalStore.getState().close();
    expect(useModalStore.getState().modal).toBeNull();
  });
});
