import { exec } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { policy } from "../policy.ts";
import { erroredResult, passedOrFailed, type GateFinding } from "../result.ts";

export interface CommitInfo {
  sha: string;
  header: string;
  body: string;
}

const HEADER = new RegExp(
  `^(?:${policy.commitMessages.types.join("|")})(?:\\([a-z0-9-]+\\))?!?: \\S.*$`,
);

/** Validates one commit against the project's Conventional Commits + DCO rules. */
export function checkCommit(commit: CommitInfo): GateFinding[] {
  const at = (rule: string, message: string): GateFinding => ({
    file: commit.sha.slice(0, 7),
    line: null,
    rule,
    message,
  });
  const findings: GateFinding[] = [];
  if (!HEADER.test(commit.header)) {
    findings.push(at("conventional-commit", `"${commit.header}" is not "type(scope): message"`));
  }
  if (commit.header.length > policy.commitMessages.maxHeaderLength) {
    findings.push(
      at(
        "header-length",
        `header is longer than ${policy.commitMessages.maxHeaderLength} characters`,
      ),
    );
  }
  if (policy.commitMessages.requireSignOff && !/^Signed-off-by: .+ <.+>$/m.test(commit.body)) {
    findings.push(at("dco-sign-off", "missing Signed-off-by (use `git commit -s`)"));
  }
  return findings;
}

/** Parses `git log --format=%H%x1f%s%x1f%b%x1e`. */
export function parseLog(output: string): CommitInfo[] {
  return output
    .split("\x1e")
    .map((record) => record.trim())
    .filter(Boolean)
    .map((record) => {
      const [sha = "", header = "", body = ""] = record.split("\x1f");
      return { sha, header, body };
    });
}

export const commitMessages: GateDef = {
  id: "commit-messages",
  title: "Commit Messages",
  command: "node scripts/gates/run.ts --only commit-messages",
  quick: true,
  cacheable: false,
  run() {
    const base = baseOf(commitMessages);
    const range = `${policy.commitMessages.baseRef}..HEAD`;
    const log = exec("git", ["log", range, "--no-merges", "--format=%H%x1f%s%x1f%b%x1e"]);
    if (log.code !== 0) {
      return erroredResult(
        base,
        `could not read ${range}: ${log.stderr.trim()} (run \`git fetch\`)`,
      );
    }
    const commits = parseLog(log.stdout);
    const findings = commits.flatMap(checkCommit);
    return passedOrFailed(base, findings, `${commits.length} commits checked in ${range}`);
  },
};
