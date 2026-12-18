import { invoke } from "@tauri-apps/api/core";

/** Mirrors `FolderGit` in `src-tauri/src/git/folder.rs`. */
export type FolderGit =
  | { kind: "none" }
  | {
      kind: "repo";
      /** The repository's top-level folder, which may be above the conversation's folder. */
      root: string;
      /** Empty on a detached HEAD. */
      branch: string;
      /** False in a repository with no commit yet. */
      hasCommits: boolean;
      dirty: boolean;
    };

/** Has the folder of a conversation become a git repository? Read-only; asks by conversation id. */
export const conversationGitState = (conversationId: string) =>
  invoke<FolderGit>("conversation_git_state", { conversationId });
