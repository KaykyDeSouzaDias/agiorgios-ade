import { claudeConversationExists } from "@/lib/system";
import type { Session } from "@/lib/store";
import { paneId } from "@/features/terminals/terminals.store";
import { findOwner } from "./owners";

/** One id per session while its first start is being recorded (React may run the effect twice). */
const pending = new Map<string, Promise<string>>();

/** What the command needs of its owner: a session or a conversation in a plain folder. */
type Owner = Pick<Session, "id" | "conversations">;

async function create(session: Owner): Promise<string> {
  const id = crypto.randomUUID();
  const conversations = [
    ...session.conversations,
    { paneId: paneId(session.id, "claude"), id, kind: "claude" as const },
  ];
  try {
    await findOwner(session.id)?.persist({ conversations });
  } catch {
    // The terminal still starts; only a later Resume would not find the conversation.
  }
  return `claude --session-id ${id}`;
}

/**
 * Claude writes a transcript only after the first message, so an id the app chose may have nothing
 * to resume yet (the user opened Claude but never typed). Then the same id is started again.
 */
export async function startOrResume(id: string): Promise<string> {
  const saved = await claudeConversationExists(id).catch(() => true);
  return saved ? `claude --resume ${id}` : `claude --session-id ${id}`;
}

/**
 * The command that starts Claude Code in a session's terminal: resume the conversation the session
 * already has (ADR 0007), or begin one under a fresh id that is stored with the session first.
 */
export function claudeCommand(session: Owner): Promise<string> {
  const own = paneId(session.id, "claude");
  const known = session.conversations.find((c) => c.paneId === own && c.kind === "claude");
  if (known) return startOrResume(known.id);
  const inFlight = pending.get(session.id);
  if (inFlight) return inFlight;
  const started = create(session).finally(() => pending.delete(session.id));
  pending.set(session.id, started);
  return started;
}
