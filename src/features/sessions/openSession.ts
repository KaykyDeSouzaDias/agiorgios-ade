import { isFunnelError, newSession } from "@/lib/funnel";
import { describeFunnelError } from "@/lib/funnelErrors";
import { t } from "@/lib/i18n";
import { createSession, isStoreError, type Session, type Workspace } from "@/lib/store";
import { describeStoreError } from "@/lib/storeErrors";
import type { BranchMode } from "./newSessionRules";

export interface OpenSessionInput {
  workspace: Workspace;
  repo: string;
  base: string;
  branch: string;
  mode: BranchMode;
  /** Empty means "use the branch name". */
  name: string;
  continueOnPullFailure?: boolean;
  /** Git-ignored paths of the repo to copy into the worktree. */
  copyIgnored?: string[];
}

export type OpenSessionResult =
  /** `warning`: the session exists but some of the chosen files were not copied. */
  | { ok: true; session: Session; warning?: string }
  /** `pullFailed`: the base could not be updated; the user may open from the local base instead. */
  | { ok: false; message: string; pullFailed: boolean };

function describe(error: unknown): string {
  if (isFunnelError(error)) return describeFunnelError(error);
  return isStoreError(error) ? describeStoreError(error) : String(error);
}

/** The funnel's step 2: pull the base and add the worktree, then record the session. */
export async function openSession(input: OpenSessionInput): Promise<OpenSessionResult> {
  const { workspace, repo, base, branch, mode, name } = input;
  let worktree: string;
  let notCopied: string[];
  try {
    const opened = await newSession({
      repo,
      workspaceSlug: workspace.slug,
      base,
      branch,
      source: { kind: mode },
      continueOnPullFailure: input.continueOnPullFailure,
      copyIgnored: input.copyIgnored,
    });
    worktree = opened.worktree;
    notCopied = opened.notCopied;
  } catch (error) {
    const pullFailed = isFunnelError(error) && error.kind === "pullFailed";
    return { ok: false, message: describe(error), pullFailed };
  }
  try {
    const session = await createSession({
      workspaceId: workspace.id,
      name: name.trim() || branch,
      repo,
      branch,
      baseBranch: base,
    });
    const warning =
      notCopied.length > 0
        ? t("sessions.new.notCopied", { files: notCopied.join(", ") })
        : undefined;
    return { ok: true, session, warning };
  } catch (error) {
    const message = t("sessions.new.storeFailed", { path: worktree, message: describe(error) });
    return { ok: false, message, pullFailed: false };
  }
}
