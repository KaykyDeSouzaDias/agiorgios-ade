import { invoke } from "@tauri-apps/api/core";

/** Mirrors `ConvertPreview` in `src-tauri/src/git/convert.rs`: what the dialog shows before anything changes. */
export interface ConvertPreview {
  /** The repository's top-level folder: the whole repository moves, never just the subfolder. */
  repo: string;
  /** The conversation's folder inside the repository (`/`-separated); empty at the root. */
  subdir: string;
  /** The branch the repository has checked out (empty on a detached HEAD). */
  current: string;
  /** False in a repository with no commit: the base needs an empty initial commit first. */
  hasCommits: boolean;
  branches: string[];
  /** Git-ignored files and folders. They stay in the original folder. */
  ignored: string[];
}

export interface ConvertRequest {
  workspaceSlug: string;
  base: string;
  branch: string;
  /** The user agreed to an empty first commit on the base (only needed without commits). */
  createInitialCommit: boolean;
}

/** What happened to the changes that were in the folder. */
type StashOutcome =
  | { kind: "nothing" }
  | { kind: "moved" }
  /** Applying failed; the changes are still in the stash `name`. */
  | { kind: "kept"; name: string; reason: string };

export interface ConvertResult {
  repo: string;
  worktree: string;
  subdir: string;
  stash: StashOutcome;
}

/** Read-only. Asks by conversation id, never by path. Rejects with a `FunnelError`. */
export const conversationConvertPreview = (conversationId: string) =>
  invoke<ConvertPreview>("conversation_convert_preview", { conversationId });

/** Branch, worktree and the folder's changes. Rejects with a `FunnelError`. */
export const conversationConvert = (conversationId: string, request: ConvertRequest) =>
  invoke<ConvertResult>("conversation_convert", { conversationId, request });
