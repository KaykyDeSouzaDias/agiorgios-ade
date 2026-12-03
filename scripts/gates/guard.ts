/**
 * Rule of the Claude Code hook (`.claude/settings.json`): the agent neither creates nor updates a PR
 * without a green `full` report for the current commit. The decision is pure and tested; whoever
 * queries git and GitHub is `claude-guard.ts`.
 */

export interface GuardProbes {
  /** Expensive queries, made only when the command needs them. */
  hasOpenPr(): boolean;
  hasFreshFullReport(): boolean;
}

export type GuardDecision = { allow: true } | { allow: false; reason: string };

const PR_CREATE = /(?:^|[\s;&|(])gh\s+pr\s+create(?:\s|$)/;
const GIT_PUSH = /(?:^|[\s;&|(])git\s+(?:-C\s+\S+\s+)?push(?:\s|$)/;

const HOW_TO_FIX =
  "Run `pnpm gates` (or `pnpm pr`, which runs the gates, pushes and creates the PR) in a separate command, fix what fails and leave the tree committed.";

export function decideGuard(command: string, probes: GuardProbes): GuardDecision {
  if (PR_CREATE.test(command)) {
    return probes.hasFreshFullReport()
      ? { allow: true }
      : {
          allow: false,
          reason: `Creating a PR is blocked: there is no green \`full\` report for the current commit. ${HOW_TO_FIX}`,
        };
  }
  if (GIT_PUSH.test(command) && !command.includes("--dry-run") && probes.hasOpenPr()) {
    return probes.hasFreshFullReport()
      ? { allow: true }
      : {
          allow: false,
          reason: `Push is blocked: this branch has an open PR and updating it needs the green \`full\` report of the current commit. ${HOW_TO_FIX}`,
        };
  }
  return { allow: true };
}
