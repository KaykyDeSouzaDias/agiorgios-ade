// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseKnip } from "./gates/dead-code.ts";
import { parseJscpd } from "./gates/duplication.ts";
import { parseCargoAudit, parsePnpmAudit } from "./gates/security-audit.ts";

describe("dead code and duplication parsers", () => {
  it("turns knip files and per-category issues into findings", () => {
    const json = JSON.stringify({
      files: ["src/old.ts"],
      issues: [{ file: "src/a.ts", exports: [{ name: "unused", line: 3 }], dependencies: [] }],
    });
    expect(parseKnip(json)).toEqual([
      {
        file: "src/old.ts",
        line: null,
        rule: "unused-file",
        message: "file is not reachable from any entry point",
      },
      { file: "src/a.ts", line: 3, rule: "unused-exports", message: "unused" },
    ]);
  });

  it("reads the duplication percentage and the clones", () => {
    const json = JSON.stringify({
      statistics: { total: { percentage: 1.5, clones: 1 } },
      duplicates: [
        { firstFile: { name: "a.ts", start: 4 }, secondFile: { name: "b.ts" }, lines: 9 },
      ],
    });
    expect(parseJscpd(json)).toEqual({
      percentage: 1.5,
      findings: [
        { file: "a.ts", line: 4, rule: "duplicated-code", message: "9 lines also in b.ts" },
      ],
    });
  });
});

describe("audit parsers", () => {
  it("reads pnpm advisories with their severity", () => {
    const json = JSON.stringify({
      advisories: {
        "1": { module_name: "left-pad", severity: "high", title: "Bad", url: "https://x" },
      },
    });
    expect(parsePnpmAudit(json)).toEqual([
      {
        severity: "high",
        finding: { file: "left-pad", line: null, rule: "pnpm-audit", message: "Bad (https://x)" },
      },
    ]);
    expect(parsePnpmAudit("{}")).toEqual([]);
  });

  it("treats every cargo-audit vulnerability as failing", () => {
    const json = JSON.stringify({
      vulnerabilities: {
        list: [
          { advisory: { id: "RUSTSEC-1", title: "Boom", cvss: null }, package: { name: "crate" } },
        ],
      },
    });
    expect(parseCargoAudit(json)).toEqual([
      {
        severity: "high",
        finding: { file: "crate", line: null, rule: "RUSTSEC-1", message: "Boom" },
      },
    ]);
  });
});
