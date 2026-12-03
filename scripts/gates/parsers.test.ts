// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseBuildWarnings } from "./gates/build.ts";
import { parseCargoFmt, parseClippy, parseEslint, parsePrettier } from "./gates/code-style.ts";
import { checkCommit, parseLog } from "./gates/commit-messages.ts";
import { scanFocused } from "./gates/focused-tests.ts";
import { splitBySeverity } from "./gates/security-audit.ts";
import { checkCoverage } from "./gates/testing.ts";
import { parseTsc } from "./gates/type-safety.ts";

describe("tool output parsers", () => {
  it("parses tsc errors", () => {
    const out = "src/a.ts(3,5): error TS2322: Type 'x' is not assignable.\nFound 1 error.";
    expect(parseTsc(out)).toEqual([
      { file: "src/a.ts", line: 3, rule: "TS2322", message: "Type 'x' is not assignable." },
    ]);
  });

  it("parses prettier, ignoring its summary line", () => {
    const out =
      "Checking formatting...\n[warn] src/a.ts\n[warn] Code style issues found in 1 file.";
    expect(parsePrettier(out).map((f) => f.file)).toEqual(["src/a.ts"]);
  });

  it("parses eslint json, counting warnings", () => {
    const json = JSON.stringify([
      {
        filePath: "a.ts",
        messages: [
          { line: 2, ruleId: "no-x", message: "bad" },
          { ruleId: null, message: "parse" },
        ],
      },
    ]);
    expect(parseEslint(json)).toEqual([
      { file: "a.ts", line: 2, rule: "no-x", message: "bad" },
      { file: "a.ts", line: null, rule: "eslint", message: "parse" },
    ]);
  });

  it("parses cargo fmt diffs", () => {
    expect(parseCargoFmt("Diff in src/lib.rs:12:\n-a\n+b")).toEqual([
      { file: "src/lib.rs", line: 12, rule: "rustfmt", message: "not formatted" },
    ]);
  });

  it("parses clippy json lines, warnings included", () => {
    const line = JSON.stringify({
      reason: "compiler-message",
      message: {
        level: "warning",
        message: "unused",
        code: { code: "unused_variables" },
        spans: [{ file_name: "src/x.rs", line_start: 4, is_primary: true }],
      },
    });
    expect(parseClippy(`${line}\n{"reason":"build-finished"}`)).toEqual([
      { file: "src/x.rs", line: 4, rule: "unused_variables", message: "unused" },
    ]);
  });

  it("parses build warnings from vite and rustc", () => {
    expect(parseBuildWarnings("vite", "(!) Some chunks are larger")).toHaveLength(1);
    const rustc = "warning: unused import: `x`\nwarning: `agiorgios` (lib) generated 1 warning";
    expect(parseBuildWarnings("cargo", rustc)).toHaveLength(1);
  });

  it("splits advisories by the failing severities", () => {
    const finding = { file: "pkg", line: null, rule: "r", message: "m" };
    const { failing, notes } = splitBySeverity([
      { severity: "high", finding },
      { severity: "moderate", finding },
    ]);
    expect(failing).toHaveLength(1);
    expect(notes).toHaveLength(1);
  });
});

describe("rules", () => {
  it("accepts a conventional, signed-off commit", () => {
    const commit = {
      sha: "abcdef1234",
      header: "feat(sessions): add save action",
      body: "Signed-off-by: A B <a@b.c>",
    };
    expect(checkCommit(commit)).toEqual([]);
  });

  it("rejects a bad header and a missing sign-off", () => {
    const rules = checkCommit({ sha: "abcdef1234", header: "added stuff", body: "" }).map(
      (f) => f.rule,
    );
    expect(rules).toEqual(["conventional-commit", "dco-sign-off"]);
  });

  it("parses git log records", () => {
    const log = ["abc", "feat: x", "body"].join("\u001f") + "\u001e";
    expect(parseLog(log)).toEqual([{ sha: "abc", header: "feat: x", body: "body" }]);
  });

  it("finds focused and skipped tests, in TypeScript and Rust", () => {
    const only = ["it", ".", "on", "ly", "('x', () => {})"].join("");
    const ignore = ["#[", "ig", "nore]"].join("");
    expect(scanFocused("a.test.ts", `describe('a', () => {\n  ${only}\n})`)).toHaveLength(1);
    expect(scanFocused("lib.rs", `${ignore}\nfn t() {}`)).toHaveLength(1);
    expect(scanFocused("a.test.ts", "it('fine', () => {})")).toEqual([]);
  });

  it("flags only the coverage metrics below the floor", () => {
    const pct = (n: number) => ({ pct: n });
    const findings = checkCoverage({
      total: { lines: pct(90), branches: pct(70), functions: pct(80), statements: pct(95) },
    });
    expect(findings.map((f) => f.rule)).toEqual(["coverage-branches"]);
  });
});
