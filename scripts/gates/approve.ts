/**
 * `pnpm gates:approve <pr-number> [--dry-run]`: runs the full gates on the PR head (if there is no
 * green run for it yet) and publishes the `local-gates` commit status that the ruleset of `main`
 * requires. Run it after `gh pr checkout <n>` and after reading the diff.
 * `--dry-run` decides and prints the command without publishing. Glue only; rules in approve-rules.ts.
 */
import { spawnSync } from "node:child_process";
import process from "node:process";
import { decideApproval, statusArgs } from "./approve-rules.ts";
import { hasFreshFullReport, isDirty, run } from "./repo.ts";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const number = args.find((arg) => /^\d+$/.test(arg));
if (!number) fail("Usage: pnpm gates:approve <pr-number> [--dry-run]");

const view = run("gh", ["pr", "view", number, "--json", "state,headRefOid"]);
if (!view.ok) fail(`Could not read PR #${number} (is \`gh\` installed and logged in?).`);
const pr = JSON.parse(view.out) as { state: string; headRefOid: string };
const localHead = run("git", ["rev-parse", "HEAD"]).out;

if (localHead === pr.headRefOid && !isDirty() && !hasFreshFullReport()) {
  console.log(`No green full run for ${localHead.slice(0, 7)} yet: running the gates.`);
  spawnSync("node", ["scripts/gates/run.ts"], { stdio: "inherit" });
}

const decision = decideApproval({
  prState: pr.state,
  prHead: pr.headRefOid,
  localHead,
  clean: !isDirty(),
  freshFull: hasFreshFullReport(),
});
if (!decision.ok) fail(`Not approved: ${decision.reason}.`);

const command = statusArgs(pr.headRefOid, "Full quality gates passed locally (maintainer run)");
if (dryRun) {
  console.log(`Would run: gh ${command.join(" ")}`);
} else if (run("gh", command).ok) {
  console.log(`Published \`local-gates\` on ${pr.headRefOid.slice(0, 7)} of PR #${number}.`);
} else {
  fail("`gh api` failed to publish the status (do you have write access?).");
}
