// @vitest-environment node
import { describe, expect, it } from "vitest";
import { decideGuard } from "./guard.ts";

const probes = (openPr: boolean, fresh: boolean) => ({
  hasOpenPr: () => openPr,
  hasFreshFullReport: () => fresh,
});

describe("Claude Code guard", () => {
  it("blocks `gh pr create` without a fresh full report", () => {
    expect(decideGuard("gh pr create --title x", probes(false, false)).allow).toBe(false);
    expect(decideGuard("gh pr create --title x", probes(false, true)).allow).toBe(true);
  });

  it("blocks a push to a branch with an open PR without a fresh full report", () => {
    expect(decideGuard("git push origin HEAD", probes(true, false)).allow).toBe(false);
    expect(decideGuard("git push origin HEAD", probes(true, true)).allow).toBe(true);
  });

  it("lets a first push (no PR) and a dry run through", () => {
    expect(decideGuard("git push -u origin HEAD", probes(false, false)).allow).toBe(true);
    expect(decideGuard("git push --dry-run", probes(true, false)).allow).toBe(true);
  });

  it("ignores unrelated commands", () => {
    expect(decideGuard("pnpm test", probes(true, false)).allow).toBe(true);
  });
});
