import { invoke } from "@tauri-apps/api/core";

/** Types mirror `src-tauri/src/store/model.rs`; keep them in sync. */

type WorkspaceRule = "careful" | "free";
type SessionStatus = "active" | "saved";
type ConversationKind = "claude" | "codex";

interface Preset {
  name: string;
  path: string;
  preparationCommand?: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  rule: WorkspaceRule;
  presets: Preset[];
}

export interface ConversationRef {
  paneId: string;
  id: string;
  kind: ConversationKind;
}

/** A terminal a session had when it was saved (mirrors `PaneRef` in Rust). */
interface PaneRef {
  id: string;
  kind: "claude" | "shell" | "extra";
  /** Only for extra terminals: the session's worktree or the repo folder. */
  place?: "worktree" | "repo";
}

export interface Session {
  id: string;
  workspaceId: string;
  name: string;
  repo: string;
  branch: string;
  baseBranch: string;
  status: SessionStatus;
  conversations: ConversationRef[];
  /** The terminals open at the last save, empty before the first one. */
  panes: PaneRef[];
  /** The dock arrangement at the last save (JSON text), empty before the first one. */
  layout: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface StoreData {
  schemaVersion: number;
  workspaces: Workspace[];
  sessions: Session[];
}

export interface NewWorkspace {
  name: string;
  rule: WorkspaceRule;
  presets?: Preset[];
}

export type WorkspacePatch = Partial<Pick<Workspace, "name" | "rule" | "presets">>;

export interface NewSession {
  workspaceId: string;
  name: string;
  repo: string;
  branch: string;
  baseBranch: string;
}

export type SessionPatch = Partial<
  Pick<Session, "name" | "status" | "conversations" | "panes" | "layout" | "notes">
>;

/** Mirrors `StoreError` in Rust: what a rejected store command carries. */
export type StoreError =
  | { kind: "io"; message: string }
  | { kind: "corrupt"; message: string; backupPath: string }
  | { kind: "unsupportedVersion"; found: number; supported: number }
  | { kind: "notFound"; entity: string; id: string }
  | { kind: "validation"; field: string; message: string }
  | { kind: "branchTaken"; sessionId: string }
  | { kind: "workspaceNotEmpty"; sessionCount: number };

/** A Record keyed by the union makes the compiler reject a missing or extra kind. */
const KINDS: Record<StoreError["kind"], true> = {
  io: true,
  corrupt: true,
  unsupportedVersion: true,
  notFound: true,
  validation: true,
  branchTaken: true,
  workspaceNotEmpty: true,
};

/** Narrows whatever a rejected `invoke` threw to a typed store error. */
export function isStoreError(value: unknown): value is StoreError {
  if (typeof value !== "object" || value === null || !("kind" in value)) return false;
  return typeof value.kind === "string" && Object.hasOwn(KINDS, value.kind);
}

export const loadStore = () => invoke<StoreData>("store_snapshot");

export const createWorkspace = (input: NewWorkspace) =>
  invoke<Workspace>("store_create_workspace", { input });

export const updateWorkspace = (id: string, patch: WorkspacePatch) =>
  invoke<Workspace>("store_update_workspace", { id, patch });

export const deleteWorkspace = (id: string) => invoke<null>("store_delete_workspace", { id });

export const createSession = (input: NewSession) =>
  invoke<Session>("store_create_session", { input });

export const updateSession = (id: string, patch: SessionPatch) =>
  invoke<Session>("store_update_session", { id, patch });

export const deleteSession = (id: string) => invoke<null>("store_delete_session", { id });

export const worktreePath = (sessionId: string) =>
  invoke<string>("store_worktree_path", { sessionId });

/** Where a session's worktree would go, before the session exists. */
export const previewWorktree = (workspaceId: string, repo: string, branch: string) =>
  invoke<string>("store_preview_worktree", { workspaceId, repo, branch });
