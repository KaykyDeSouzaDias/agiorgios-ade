import { invoke } from "@tauri-apps/api/core";

/** Where the session's branch comes from. */
type BranchSource = { kind: "new" } | { kind: "existing" } | { kind: "remote"; remote: string };

export interface NewSessionRequest {
  /** The main repo folder; it stays on the base branch. */
  repo: string;
  workspaceSlug: string;
  /** Always typed by the user, never defaulted. */
  base: string;
  branch: string;
  source?: BranchSource;
  /** Open from the local base although `git pull --ff-only` failed. */
  continueOnPullFailure?: boolean;
  /** Git-ignored paths of the repo to copy into the new worktree. */
  copyIgnored?: string[];
}

type PullOutcome = { kind: "ok" } | { kind: "skipped" } | { kind: "failed"; reason: string };

export interface NewSessionResult {
  worktree: string;
  pull: PullOutcome;
  /** Asked-for ignored paths that are not in the worktree. */
  notCopied: string[];
}

/** Errors of New and Resume, as serialized by the Rust side. */
export type FunnelError =
  | { kind: "invalidName"; name: string }
  | { kind: "baseNotFound" }
  | { kind: "repoNotOnBase"; current: string }
  | { kind: "pullFailed"; reason: string }
  | { kind: "branchExists" }
  | { kind: "branchNotFound" }
  | { kind: "branchCheckedOut"; path: string }
  | { kind: "pathExists"; path: string }
  | { kind: "notARepository" }
  | { kind: "needsInitialCommit" }
  | { kind: "git"; message: string };

export interface ResumeRequest {
  repo: string;
  workspaceSlug: string;
  branch: string;
  /** Used only when the local branch is gone. */
  remote?: string;
  /** The user's own preset command (never read from the repo); empty means none. */
  prepareCommand?: string;
}

type PrepareOutcome =
  { kind: "skipped" } | { kind: "ok"; output: string } | { kind: "failed"; reason: string };

export interface ResumeResult {
  worktree: string;
  prepare: PrepareOutcome;
}

export interface SaveRequest {
  repo: string;
  worktree: string;
  /** Used for the WIP commit message `wip: <name>`. */
  sessionName: string;
  /** The user saw the list of ignored files that will be deleted and agreed. */
  acceptIgnoredLoss?: boolean;
}

export interface SaveResult {
  /** A WIP commit was made. */
  committed: boolean;
}

export type SaveError =
  | { kind: "ignoredFiles"; paths: string[] }
  | { kind: "notAWorktree"; path: string; leftovers: string[] }
  | { kind: "git"; message: string };

export interface HealthRequest {
  repo: string;
  worktree: string;
  branch: string;
  /** Current time in Unix seconds. */
  nowUnix: number;
}

export interface SessionHealth {
  worktreeExists: boolean;
  /** The repo has a remote configured. */
  hasRemote: boolean;
  sizeBytes: number;
  dirty: boolean;
  unpushedCommits: number;
  /** `hasRemote` and nothing unpushed, judged from local remote-tracking refs (no fetch). */
  pushed: boolean;
  daysIdle: number;
}

/** Local branches of a repo folder and the one it has checked out. */
export interface BranchList {
  current: string;
  branches: string[];
}

/** Rejects with a {@link FunnelError} when the folder is not a git repo. */
export function gitBranches(repo: string): Promise<BranchList> {
  return invoke<BranchList>("git_branches", { repo });
}

/** Git-ignored files of a repo, and folders ending in `/`. Rejects with a {@link FunnelError}. */
export function repoIgnoredFiles(repo: string): Promise<string[]> {
  return invoke<string[]>("repo_ignored_files", { repo });
}

/** Pull the base, then open the worktree. Rejects with a {@link FunnelError}. */
export function newSession(request: NewSessionRequest): Promise<NewSessionResult> {
  return invoke<NewSessionResult>("new_session", { request });
}

/** Recreate the worktree at the same path and run the preparation command. No pull. */
export function resumeSession(request: ResumeRequest): Promise<ResumeResult> {
  return invoke<ResumeResult>("resume_session", { request });
}

/** Kill the session's process tree first. Rejects with a {@link SaveError}. */
export function saveSession(request: SaveRequest): Promise<SaveResult> {
  return invoke<SaveResult>("save_session", { request });
}

/** Git-ignored files the folder holds: what Save would delete with it. */
export function sessionIgnoredFiles(worktree: string): Promise<string[]> {
  return invoke<string[]>("session_ignored_files", { worktree });
}

/** Read-only facts for the cleanup list. */
export function sessionHealth(request: HealthRequest): Promise<SessionHealth> {
  return invoke<SessionHealth>("session_health", { request });
}

const FUNNEL_ERROR_KINDS = [
  "invalidName",
  "baseNotFound",
  "repoNotOnBase",
  "pullFailed",
  "branchExists",
  "branchNotFound",
  "branchCheckedOut",
  "pathExists",
  "notARepository",
  "needsInitialCommit",
  "git",
];

function kindOf(error: unknown): unknown {
  return typeof error === "object" && error !== null
    ? (error as { kind?: unknown }).kind
    : undefined;
}

/** Narrows what a rejected New/Resume call carries (it is `unknown` in a `catch`). */
export function isFunnelError(error: unknown): error is FunnelError {
  return typeof kindOf(error) === "string" && FUNNEL_ERROR_KINDS.includes(kindOf(error) as string);
}

/** Narrows what a rejected Save/Health call carries. */
export function isSaveError(error: unknown): error is SaveError {
  return ["ignoredFiles", "notAWorktree", "git"].includes(kindOf(error) as string);
}
