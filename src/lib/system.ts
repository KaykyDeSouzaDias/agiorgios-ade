import { invoke } from "@tauri-apps/api/core";

/** Resident memory of the app and the processes it started, in bytes; 0 when unknown. */
export const appMemory = () => invoke<number>("app_memory");

/** Whether Claude Code saved a transcript for the conversation, so `--resume` has something to open. */
export const claudeConversationExists = (id: string) =>
  invoke<boolean>("claude_conversation_exists", { id });

/** Ids of the Claude Code conversations started in `cwd` since `sinceMs`, oldest first. */
export const claudeConversationsSince = (cwd: string, sinceMs: number) =>
  invoke<string[]>("claude_conversations_since", { cwd, sinceMs });

/** Why VS Code could not be opened; the Rust side rejects with one of these codes. */
export type EditorError = "worktree-missing" | "vscode-not-found";

/** Opens the session's worktree in VS Code. Rejects with an {@link EditorError} code. */
export const openInVscode = (sessionId: string) => invoke<null>("open_in_vscode", { sessionId });

/** Shows the session's folder in the file manager. Rejects with "worktree-missing" or "file-manager-not-found". */
export const revealSessionFolder = (sessionId: string) =>
  invoke<null>("reveal_session_folder", { sessionId });
