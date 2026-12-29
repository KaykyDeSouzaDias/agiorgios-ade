import { folderName } from "@/features/workspaces/slug";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { t } from "@/lib/i18n";
import type { Session } from "@/lib/store";
import { saveSessionFlow } from "./lifecycle";
import { openSession } from "./openSession";
import {
  createJobId,
  useQueueStore,
  type CreateRequest,
  type JobOutcome,
  type QueueJob,
} from "./queue.store";
import { useSessionsStore } from "./sessions.store";

let draining = false;

async function createSessionFlow(request: CreateRequest): Promise<JobOutcome> {
  const { workspaceId, savePreset, ...input } = request;
  // Read when the job runs, not when it was queued: earlier jobs may have added presets.
  const workspace = useWorkspacesStore.getState().workspaces.find((w) => w.id === workspaceId);
  if (!workspace) return { ok: false, message: t("errors.notFound", { entity: "workspace" }) };
  const result = await openSession({ ...input, workspace });
  if (!result.ok) return result;
  const { repo } = request;
  if (savePreset && !workspace.presets.some((p) => p.path === repo)) {
    const presets = [...workspace.presets, { name: folderName(repo), path: repo }];
    await useWorkspacesStore.getState().update(workspaceId, { presets });
  }
  // Joins the rail without taking the user away from what they are doing.
  useSessionsStore.getState().insert(result.session);
  return { ok: true, session: result.session, warning: result.warning };
}

async function run(job: QueueJob): Promise<JobOutcome> {
  try {
    if (job.kind === "create") return await createSessionFlow(job.request);
    return await saveSessionFlow(job.session, job.worktree, job.acceptIgnoredLoss);
  } catch (error) {
    // A job that throws must not stay "running" forever.
    return { ok: false, message: String(error) };
  }
}

/** Runs the waiting jobs one at a time, so two of them never drive git in the same repo at once. */
async function drain(): Promise<void> {
  if (draining) return;
  draining = true;
  try {
    for (;;) {
      const next = useQueueStore.getState().jobs.find((j) => j.status === "queued");
      if (!next) return;
      useQueueStore.getState().start(next.id);
      useQueueStore.getState().finish(next.id, await run(next));
    }
  } finally {
    draining = false;
  }
}

/**
 * Save in the background: the session's tab closes and the rail locks it while the queue works.
 * Returns false when the session is already waiting or being saved.
 */
export function queueSave(session: Session, worktree: string, acceptIgnoredLoss: boolean): boolean {
  const added = useQueueStore.getState().enqueue({
    kind: "save",
    id: session.id,
    session,
    worktree,
    acceptIgnoredLoss,
    status: "queued",
    seen: false,
    toast: false,
  });
  if (!added) return false;
  useSessionsStore.getState().closeTab(session.id);
  void drain();
  return true;
}

/**
 * Create a session in the background: pull the base, add the worktree, record the session.
 * Returns false when that repo and branch are already waiting or being created.
 */
export function queueCreate(request: CreateRequest): boolean {
  const added = useQueueStore.getState().enqueue({
    kind: "create",
    id: createJobId(request.repo, request.branch),
    request,
    status: "queued",
    seen: false,
    toast: false,
  });
  if (added) void drain();
  return added;
}
