/**
 * `PreToolUse` hook of Claude Code for Bash (`.claude/settings.json`): reads the command the agent
 * wants to run and, if it creates or updates a PR without the green `full` report, blocks it (exit 2,
 * reason on stderr). In doubt (no `gh`, no network) it lets the command pass: the git `pre-push`
 * hook still applies.
 */
import { readFileSync } from "node:fs";
import process from "node:process";
import { decideGuard } from "./guard.ts";
import { currentBranch, hasFreshFullReport, run } from "./repo.ts";

function hasOpenPr(): boolean {
  const branch = currentBranch();
  if (!branch) return false;
  const result = run("gh", ["pr", "list", "--head", branch, "--state", "open", "--json", "number"]);
  if (!result.ok) return false;
  try {
    return (JSON.parse(result.out) as unknown[]).length > 0;
  } catch {
    return false;
  }
}

function commandOf(stdin: string): string {
  try {
    const input = JSON.parse(stdin) as { tool_input?: { command?: unknown } };
    return typeof input.tool_input?.command === "string" ? input.tool_input.command : "";
  } catch {
    return "";
  }
}

const decision = decideGuard(commandOf(readFileSync(0, "utf8")), { hasOpenPr, hasFreshFullReport });
if (!decision.allow) {
  console.error(decision.reason);
  process.exitCode = 2;
}
