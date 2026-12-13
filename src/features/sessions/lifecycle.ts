import { readLayout } from "@/features/terminals/dockLayout";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { isFunnelError, isSaveError, resumeSession, saveSession } from "@/lib/funnel";
import { describeFunnelError, describeSaveError } from "@/lib/funnelErrors";
import { t } from "@/lib/i18n";
import {
  deleteSession,
  isStoreError,
  updateSession,
  type Session,
  type SessionPatch,
  type Workspace,
} from "@/lib/store";
import { describeStoreError } from "@/lib/storeErrors";
import { discoverConversations } from "./discoverConversations";
import { useSessionsStore } from "./sessions.store";

export type LifecycleResult =
  | { ok: true; warning?: string }
  /** `ignored`: git-ignored files the folder holds; the user must accept losing them to go on. */
  | { ok: false; message: string; ignored?: string[]; leftovers?: string[] };

function describe(error: unknown): string {
  if (isSaveError(error)) return describeSaveError(error);
  if (isFunnelError(error)) return describeFunnelError(error);
  return isStoreError(error) ? describeStoreError(error) : String(error);
}

async function record(id: string, patch: SessionPatch): Promise<void> {
  const updated = await updateSession(id, patch);
  useSessionsStore.getState().replace(updated);
}

/**
 * Save: close the terminals (the folder must not be in use), WIP-commit and remove the worktree,
 * then mark the session saved. The branch and the conversation ids stay.
 */
export async function saveSessionFlow(
  session: Session,
  worktree: string,
  acceptIgnoredLoss: boolean,
): Promise<LifecycleResult> {
  const terminals = useTerminalsStore.getState();
  // Held, or the session screen (still "active") would start fresh terminals in the very folder
  // that is about to be removed, and they would keep it locked.
  terminals.hold(session.id);
  // Taken before the terminals close: which ones were open and how the user had arranged them.
  const panes = (terminals.bySession[session.id] ?? []).map(({ id, kind, place }) => ({
    id,
    kind,
    place,
  }));
  const arrangement = readLayout(session.id);
  // Nothing was running (terminals never started in this run): keep what the last save recorded.
  const snapshot: SessionPatch =
    panes.length > 0 ? { panes, layout: arrangement ? JSON.stringify(arrangement) : "" } : {};
  try {
    // While the terminals still run: one where Claude was typed by hand has no recorded id yet.
    const known = useSessionsStore.getState().sessions.find((s) => s.id === session.id);
    const conversations = await discoverConversations(session, worktree);
    if (conversations.length > (known ?? session).conversations.length) {
      snapshot.conversations = conversations;
    }
    await terminals.close(session.id);
    await saveSession({
      repo: session.repo,
      worktree,
      sessionName: session.name,
      acceptIgnoredLoss,
    });
    await record(session.id, { ...snapshot, status: "saved" });
    return { ok: true };
  } catch (error) {
    const ignored = isSaveError(error) && error.kind === "ignoredFiles" ? error.paths : undefined;
    const leftovers =
      isSaveError(error) && error.kind === "notAWorktree" && error.leftovers.length > 0
        ? error.leftovers
        : undefined;
    return { ok: false, message: describe(error), ignored, leftovers };
  } finally {
    // A failed save leaves the session active, so its terminals come back.
    terminals.release(session.id);
  }
}

/** The user's own preparation command for the session's repo, if its preset has one. */
function prepareCommandFor(session: Session, workspace: Workspace | undefined): string {
  const key = (path: string) => path.replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase();
  const preset = workspace?.presets.find((p) => key(p.path) === key(session.repo));
  return preset?.preparationCommand ?? "";
}

/**
 * Resume: recreate the worktree at the same path and run the preparation command, then mark the
 * session active (its terminals start from the session screen). A failed command is a warning:
 * the session still opens (ADR 0008).
 */
export async function resumeSessionFlow(
  session: Session,
  workspace: Workspace | undefined,
): Promise<LifecycleResult> {
  if (!workspace) return { ok: false, message: t("errors.notFound", { entity: "workspace" }) };
  try {
    const opened = await resumeSession({
      repo: session.repo,
      workspaceSlug: workspace.slug,
      branch: session.branch,
      prepareCommand: prepareCommandFor(session, workspace),
    });
    await record(session.id, { status: "active" });
    const { prepare } = opened;
    if (prepare.kind === "failed") {
      return { ok: true, warning: t("sessions.resume.prepareFailed", { reason: prepare.reason }) };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, message: describe(error) };
  }
}

/** Delete the session record. The branch stays in the repository. */
export async function deleteSessionFlow(session: Session): Promise<LifecycleResult> {
  try {
    await deleteSession(session.id);
  } catch (error) {
    return { ok: false, message: describe(error) };
  }
  useSessionsStore.getState().remove(session.id);
  return { ok: true };
}
