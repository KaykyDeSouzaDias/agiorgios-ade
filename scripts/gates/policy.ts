/**
 * Every gate limit lives here; adapters and tool configs import these values instead of repeating
 * them. Changing a limit is a reviewable decision: edit this file in a PR with an ADR if it loosens
 * a gate.
 */
export const policy = {
  complexity: { maxCognitive: 15 },
  duplication: { maxPercentage: 0, scanned: ["src", "scripts", "src-tauri/src"] },
  security: { failOn: ["high", "critical"] },
  coverage: { lines: 80, branches: 80, functions: 80, statements: 80 },
  commitMessages: {
    types: ["feat", "fix", "docs", "style", "refactor", "perf", "test", "chore", "ci", "build"],
    maxHeaderLength: 100,
    /** DCO: every commit carries `Signed-off-by:` (`git commit -s`). */
    requireSignOff: true as boolean,
    /** The gate checks the commits of `<baseRef>..HEAD`, i.e. what a push or PR brings. */
    baseRef: "origin/main",
  },
  report: { maxItemsPerGate: 10 },
} as const;
