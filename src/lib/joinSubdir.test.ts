import { describe, expect, it } from "vitest";
import { joinSubdir } from "./joinSubdir";

describe("joinSubdir", () => {
  it("is the base itself without a subfolder", () => {
    expect(joinSubdir("C:\\wt\\repo-x", "")).toBe("C:\\wt\\repo-x");
  });

  it("keeps the separator the base uses", () => {
    expect(joinSubdir("C:\\wt\\repo-x", "docs/guide")).toBe("C:\\wt\\repo-x\\docs\\guide");
    expect(joinSubdir("/home/me/repo-x/", "docs/guide")).toBe("/home/me/repo-x/docs/guide");
  });
});
