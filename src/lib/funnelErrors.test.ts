import { describe, expect, it } from "vitest";
import type { FunnelError, SaveError } from "./funnel";
import { describeFunnelError, describeSaveError } from "./funnelErrors";

describe("describeFunnelError", () => {
  const cases: [FunnelError, string][] = [
    [{ kind: "invalidName", name: "a b" }, "“a b”"],
    [{ kind: "baseNotFound" }, "base branch does not exist"],
    [{ kind: "repoNotOnBase", current: "dev" }, "dev branch"],
    [{ kind: "pullFailed", reason: "diverged" }, "diverged"],
    [{ kind: "branchExists" }, "already exists"],
    [{ kind: "branchNotFound" }, "does not exist in this"],
    [{ kind: "branchCheckedOut", path: "C:/wt/x" }, "C:/wt/x"],
    [{ kind: "pathExists", path: "C:/wt/y" }, "C:/wt/y"],
    [{ kind: "notARepository" }, "no longer inside a git repository"],
    [{ kind: "needsInitialCommit" }, "no commit yet"],
    [{ kind: "git", message: "boom" }, "boom"],
  ];

  it.each(cases)("describes %j", (error, expected) => {
    expect(describeFunnelError(error)).toContain(expected);
  });

  it("does not print an empty branch name", () => {
    expect(describeFunnelError({ kind: "repoNotOnBase", current: "" })).toContain("?");
  });
});

describe("describeSaveError", () => {
  const cases: [SaveError, string][] = [
    [{ kind: "ignoredFiles", paths: [".env", "node_modules/"] }, "2 ignored files"],
    [{ kind: "notAWorktree", path: "C:/x", leftovers: ["a.txt"] }, "C:/x"],
    [{ kind: "git", message: "boom" }, "boom"],
  ];

  it.each(cases)("describes %j", (error, expected) => {
    expect(describeSaveError(error)).toContain(expected);
  });
});
