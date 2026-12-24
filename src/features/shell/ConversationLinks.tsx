import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useConversationsStore } from "@/features/conversations/conversations.store";
import { startConversation } from "@/features/conversations/lifecycle";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ConversationDot } from "./JobDot";

/**
 * "Conversas" in the rail, outside the workspaces: plain folders where the user talks to Claude with no
 * git around (ADR 0017). Folded, only the "+" stays; the list is hidden like the sessions of a workspace.
 */
export function ConversationLinks({ collapsed }: { collapsed: boolean }) {
  const conversations = useConversationsStore((s) => s.conversations);
  const selectedId = useSessionsStore((s) => s.selectedId);
  const select = useSessionsStore((s) => s.select);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    const result = await startConversation();
    if (!result.ok && !result.cancelled) setError(result.message);
  }

  return (
    <section className="flex flex-col gap-0.5 border-t border-edge pt-1">
      <div
        className={cn(
          "flex items-center gap-1",
          collapsed ? "justify-center" : "justify-between pl-1",
        )}
      >
        {!collapsed && <h2 className="text-caption text-fog">{t("conversations.rail.title")}</h2>}
        <Tooltip content={t("conversations.rail.new")} side="right">
          <Button
            variant="chrome"
            aria-label={t("conversations.rail.new")}
            onClick={() => void create()}
          >
            <Plus aria-hidden="true" size={16} />
          </Button>
        </Tooltip>
      </div>
      {error && !collapsed && (
        <p role="alert" className="px-1 text-caption text-danger">
          {error}
        </p>
      )}
      {!collapsed &&
        (conversations.length === 0 ? (
          <p className="px-1 text-caption text-fog">{t("conversations.rail.none")}</p>
        ) : (
          <ul aria-label={t("conversations.rail.list")} className="flex flex-col gap-0.5">
            {conversations.map((conversation) => {
              const selected = conversation.id === selectedId;
              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    aria-current={selected ? "true" : undefined}
                    title={conversation.folder}
                    onClick={() => select(conversation.id)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-1 rounded-sm px-1 py-0.5 text-left text-caption",
                      selected ? "bg-surface text-ink" : "text-fog hover:bg-edge hover:text-ink",
                    )}
                  >
                    <ConversationDot id={conversation.id} />
                    <span className="truncate">{conversation.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
    </section>
  );
}
