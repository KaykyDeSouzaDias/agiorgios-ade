import { listen, type UnlistenFn } from "@tauri-apps/api/event";

/** What a Claude Code hook reported for one terminal (`src-tauri/src/jobs`). */
export interface AgentEvent {
  pane: string;
  kind: "session" | "working" | "attention" | "done" | "failed" | "interrupted" | "end";
  /** The subagent that raised it; absent for the main conversation. */
  actor?: string;
  /** What was still running when the turn ended. */
  background?: { kind: string; command?: string }[];
}

export function onAgentEvent(handler: (event: AgentEvent) => void): Promise<UnlistenFn> {
  return listen<AgentEvent>("agent-event", ({ payload }) => handler(payload));
}
