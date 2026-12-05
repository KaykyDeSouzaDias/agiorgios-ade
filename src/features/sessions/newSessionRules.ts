import type { MessageKey } from "@/lib/i18n/pt-BR";
import type { Session } from "@/lib/store";

export type BranchMode = "new" | "existing";

/** Spelling-independent repo path, like the Rust side compares them. */
function repoKey(path: string): string {
  return path.replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase();
}

interface Draft {
  repo: string;
  branch: string;
  mode: BranchMode;
  /** Local branches of the repo; empty while they are still loading. */
  branches: string[];
  sessions: Session[];
}

/** Why the branch cannot be used yet, as a message key, or null when it can. */
export function branchProblem({
  repo,
  branch,
  mode,
  branches,
  sessions,
}: Draft): MessageKey | null {
  if (branch === "") return null;
  const taken = sessions.some((s) => repoKey(s.repo) === repoKey(repo) && s.branch === branch);
  if (taken) return "sessions.new.taken";
  if (mode === "new" && branches.includes(branch)) return "sessions.new.exists";
  return null;
}
