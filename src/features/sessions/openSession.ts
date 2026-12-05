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
}

export type OpenSessionResult =
  | { ok: true; session: Session }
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
  try {
    const opened = await newSession({
      repo,
      workspaceSlug: workspace.slug,
      base,
      branch,
      source: { kind: mode },
      continueOnPullFailure: input.continueOnPullFailure,
    });
    worktree = opened.worktree;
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
    return { ok: true, session };
  } catch (error) {
    const message = t("sessions.new.storeFailed", { path: worktree, message: describe(error) });
    return { ok: false, message, pullFailed: false };
  }
}
