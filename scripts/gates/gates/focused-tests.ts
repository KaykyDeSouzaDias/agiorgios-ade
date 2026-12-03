import { readFileSync } from "node:fs";
import { exec } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { passedOrFailed, type GateFinding } from "../result.ts";

// Built from pieces so this file does not match its own patterns.
const MODIFIER = ["on", "ly"].join("");
const SKIP = ["sk", "ip"].join("");
const TS_FOCUS = new RegExp(
  `\\b(?:it|test|describe)\\.(?:${MODIFIER}|${SKIP})\\b|\\b[fx](?:it|describe)\\(`,
);
const RUST_IGNORE = new RegExp(`#\\[${["ig", "nore"].join("")}\\b`);

/** Finds focused or skipped tests in one file's text. */
export function scanFocused(file: string, text: string): GateFinding[] {
  const pattern = file.endsWith(".rs") ? RUST_IGNORE : TS_FOCUS;
  const findings: GateFinding[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    if (pattern.test(line)) {
      findings.push({
        file,
        line: index + 1,
        rule: "focused-or-skipped-test",
        message: "a focused or skipped test hides coverage",
      });
    }
  });
  return findings;
}

const isTestFile = (file: string) =>
  /\.test\.tsx?$/.test(file) || (file.endsWith(".rs") && file.startsWith("src-tauri/"));

export const focusedTests: GateDef = {
  id: "focused-tests",
  title: "Focused/Skipped Tests",
  command: "node scripts/gates/run.ts --only focused-tests",
  quick: true,
  cacheable: true,
  run() {
    const base = baseOf(focusedTests);
    const files = exec("git", ["ls-files", "--cached", "--others", "--exclude-standard"])
      .stdout.split(/\r?\n/)
      .filter((file) => isTestFile(file) && !file.startsWith("scripts/gates/"));
    const findings = files.flatMap((file) => scanFocused(file, readFileSync(file, "utf8")));
    return passedOrFailed(base, findings, `${files.length} test files scanned`);
  },
};
