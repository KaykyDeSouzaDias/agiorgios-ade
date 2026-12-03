/**
 * `pnpm pr [gh pr create arguments]`: creates or updates the PR of the current branch after running
 * every local gate.
 *
 *  1. requires a committed tree and runs the `full` profile (`run.ts`);
 *  2. if any gate fails, stops with no push and no PR;
 *  3. pushes (the pre-push hook reuses the green result and does not repeat the gates);
 *  4. creates the PR with the given arguments (docs/pull-requests.md), or does nothing if one exists.
 *
 * Glue only; the logic is in plan.ts.
 */
import { spawnSync } from "node:child_process";
import process from "node:process";
import { currentBranch, isDirty, run } from "./repo.ts";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function inherit(command: string, args: string[]): boolean {
  return spawnSync(command, args, { stdio: "inherit" }).status === 0;
}

function existingPr(branch: string): number | null {
  const result = run("gh", ["pr", "list", "--head", branch, "--state", "open", "--json", "number"]);
  if (!result.ok) fail("Could not query PRs on GitHub (is `gh` installed and logged in?).");
  const [first] = JSON.parse(result.out) as { number: number }[];
  return first?.number ?? null;
}

function main(): void {
  const args = process.argv.slice(2);
  const branch = currentBranch();
  if (!branch || branch === "main") fail("Run `pnpm pr` on a working branch, not on main.");
  if (isDirty()) fail("There are uncommitted changes: commit first, the gates count per commit.");

  if (!inherit("node", ["scripts/gates/run.ts"]))
    fail("\nGates failed: nothing was sent. Fix them and run `pnpm pr` again.");
  if (!inherit("git", ["push", "--set-upstream", "origin", "HEAD"])) fail("The push failed.");

  const existing = existingPr(branch);
  if (existing !== null) {
    if (args.length > 0) console.log(`PR #${existing} already exists; ignoring the arguments.`);
    return;
  }
  if (args.length === 0)
    fail("This branch has no PR yet: pass the gh arguments (e.g. --title, --body-file).");
  const created = run("gh", ["pr", "create", ...args]);
  if (!created.ok) fail("`gh pr create` failed.");
  console.log(created.out);
}

main();
