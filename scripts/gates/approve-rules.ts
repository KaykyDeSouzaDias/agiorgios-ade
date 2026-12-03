/**
 * Rules of `pnpm gates:approve <pr>`: the maintainer publishes a `local-gates` commit status on the
 * head of a PR after the full gates passed on exactly that commit. The ruleset of `main` requires
 * that status, so nothing merges without the maintainer's run. Only people with write access can
 * publish a commit status, so a contributor cannot forge it. Pure functions; glue is in approve.ts.
 */

/** The status context the ruleset of `main` requires. */
export const STATUS_CONTEXT = "local-gates";

export interface ApprovalFacts {
  /** `OPEN`, `MERGED` or `CLOSED`, as `gh pr view` reports it. */
  prState: string;
  /** Head commit of the PR on GitHub. */
  prHead: string;
  /** Commit checked out locally. */
  localHead: string;
  /** No uncommitted changes locally. */
  clean: boolean;
  /** A green full gates run is recorded for `localHead`. */
  freshFull: boolean;
}

export type Approval = { ok: true } | { ok: false; reason: string };

/** The status is only worth publishing if the gates passed on the very commit GitHub will merge. */
export function decideApproval(facts: ApprovalFacts): Approval {
  if (facts.prState !== "OPEN")
    return { ok: false, reason: `the PR is ${facts.prState}, not open` };
  if (facts.localHead !== facts.prHead) {
    return {
      ok: false,
      reason: "the checked-out commit is not the PR head: run `gh pr checkout <n>` first",
    };
  }
  if (!facts.clean)
    return { ok: false, reason: "there are uncommitted changes in the working tree" };
  if (!facts.freshFull)
    return { ok: false, reason: "the full gates are not green for this commit" };
  return { ok: true };
}

/** Arguments for `gh api` that publish the green status on `sha`. */
export function statusArgs(sha: string, description: string): string[] {
  return [
    "api",
    `repos/{owner}/{repo}/statuses/${sha}`,
    "-f",
    "state=success",
    "-f",
    `context=${STATUS_CONTEXT}`,
    "-f",
    `description=${description}`,
  ];
}
