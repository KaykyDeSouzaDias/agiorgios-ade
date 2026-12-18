import type { Conversation } from "@/lib/store";

/** A conversation record for tests. */
export const conversation = (id: string, more: Partial<Conversation> = {}): Conversation => ({
  id,
  name: `chat ${id}`,
  folder: `C:/notes/${id}`,
  conversations: [],
  panes: [],
  layout: "",
  notes: "",
  gitPromptDismissed: false,
  createdAt: 1,
  updatedAt: 1,
  ...more,
});
