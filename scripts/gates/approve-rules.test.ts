// @vitest-environment node
import { describe, expect, it } from "vitest";
import { decideApproval, statusArgs, STATUS_CONTEXT, type ApprovalFacts } from "./approve-rules.ts";

const good: ApprovalFacts = {
  prState: "OPEN",
  prHead: "abc",
  localHead: "abc",
  clean: true,
  freshFull: true,
};

describe("decideApproval", () => {
  it("approves an open PR whose head passed the full gates on a clean tree", () => {
    expect(decideApproval(good)).toEqual({ ok: true });
  });

  it("refuses a PR that is not open", () => {
    expect(decideApproval({ ...good, prState: "MERGED" })).toMatchObject({ ok: false });
  });

  it("refuses when the checked-out commit is not the PR head", () => {
    const result = decideApproval({ ...good, localHead: "other" });
    expect(result).toMatchObject({ ok: false });
    expect(JSON.stringify(result)).toContain("gh pr checkout");
  });

  it("refuses a dirty tree and a missing green full run", () => {
    expect(decideApproval({ ...good, clean: false })).toMatchObject({ ok: false });
    expect(decideApproval({ ...good, freshFull: false })).toMatchObject({ ok: false });
  });
});

describe("statusArgs", () => {
  it("publishes a success status with the required context on the given commit", () => {
    const args = statusArgs("deadbeef", "ok");
    expect(args[1]).toBe("repos/{owner}/{repo}/statuses/deadbeef");
    expect(args).toContain("state=success");
    expect(args).toContain(`context=${STATUS_CONTEXT}`);
  });
});
