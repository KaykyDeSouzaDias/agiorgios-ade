import type { MessageKey } from "@/lib/i18n/en";
import type { Session } from "@/lib/store";

export type BranchMode = "new" | "existing";

/** Spelling-independent repo path, like the Rust side compares them. */
export function repoKey(path: string): string {
  return path.replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase();
}

interface Draft {
  repo: string;
  branch: string;
  mode: BranchMode;
  /** Local branches of the repo; empty while they are still loading. */
  branches: string[];
  sessions: Session[];
  /** Sessions still in the queue. */
  creating: { repo: string; branch: string }[];
}

/** Why the branch cannot be used yet, as a message key, or null when it can. */
export function branchProblem({
  repo,
  branch,
  mode,
  branches,
  sessions,
  creating,
}: Draft): MessageKey | null {
  if (branch === "") return null;
  const same = (s: { repo: string; branch: string }) =>
    repoKey(s.repo) === repoKey(repo) && s.branch === branch;
  if (sessions.some(same)) return "sessions.new.taken";
  if (creating.some(same)) return "sessions.new.queued";
  if (mode === "new" && branches.includes(branch)) return "sessions.new.exists";
  return null;
}
