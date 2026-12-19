import { Terminal, Trash2 } from "lucide-react";
import { lazy, Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useModalStore } from "@/features/shell/modal.store";
import { PageHeader } from "@/features/shell/PageHeader";
import { useOwnerTerminals } from "@/features/sessions/useSessionTerminals";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { t } from "@/lib/i18n";
import { updateConversation, type Conversation } from "@/lib/store";
import { cn } from "@/lib/utils";
import { GitBanner } from "./GitBanner";
import { useConversationsStore } from "./conversations.store";
import { useFolderGit } from "./useFolderGit";

// The docking library is large: it loads as its own chunk, like on a session screen.
const PaneDock = lazy(() =>
  import("@/features/terminals/PaneDock").then((m) => ({ default: m.PaneDock })),
);

/** A conversation in a plain folder: Claude Code and a shell open right there, with no git around them. */
export function ConversationPage({ conversation }: { conversation: Conversation }) {
  const { id, folder } = conversation;
  useOwnerTerminals(id, true, folder, () => folder);
  const panes = useTerminalsStore((s) => s.bySession[id]) ?? [];
  const addExtra = useTerminalsStore((s) => s.addExtra);
  const closeOne = useTerminalsStore((s) => s.closeOne);
  const openModal = useModalStore((s) => s.open);
  const git = useFolderGit(id);
  const replace = useConversationsStore((s) => s.replace);
  const offerSession = git?.kind === "repo" && !conversation.gitPromptDismissed;

  async function dismissGit() {
    try {
      replace(await updateConversation(id, { gitPromptDismissed: true }));
    } catch {
      // The suggestion stays; the user can dismiss it again.
    }
  }

  return (
    <div
      className={cn(
        "grid h-full min-h-0 grid-cols-[minmax(0,1fr)]",
        offerSession ? "grid-rows-[auto_auto_minmax(0,1fr)]" : "grid-rows-[auto_minmax(0,1fr)]",
      )}
    >
      <PageHeader
        title={conversation.name}
        subtitle={
          <span className="block truncate text-mono" title={folder}>
            {folder}
          </span>
        }
        actions={
          <>
            <Button
              variant="secondary"
              disabled={panes.length === 0}
              title={t("conversations.page.newTerminal.hint")}
              // The folder is the only place a conversation has; it is stored as the "worktree" place.
              onClick={() => addExtra(id, folder, "worktree")}
            >
              <Terminal aria-hidden="true" size={16} />
              {t("conversations.page.newTerminal")}
            </Button>
            <Tooltip content={t("conversations.page.delete")}>
              <Button
                variant="danger-ghost"
                className="w-4 px-0"
                aria-label={t("conversations.page.delete")}
                onClick={() => openModal({ kind: "deleteConversation", conversationId: id })}
              >
                <Trash2 aria-hidden="true" size={16} />
              </Button>
            </Tooltip>
          </>
        }
      />
      {offerSession && (
        <GitBanner
          repo={git}
          onConvert={() => openModal({ kind: "convertConversation", conversationId: id })}
          onDismiss={() => void dismissGit()}
        />
      )}
      <div className="min-h-0 bg-canvas">
        {panes.length > 0 && (
          <Suspense fallback={null}>
            <PaneDock
              key={id}
              layoutName={id}
              onClosePane={(paneId) => closeOne(id, paneId)}
              panes={panes.map((pane, index) => ({
                id: pane.id,
                title:
                  pane.kind === "claude"
                    ? t("sessions.page.claude")
                    : t("conversations.page.shell"),
                badge: t("sessions.page.pty", { number: index + 1 }),
                resume: pane.resume,
                closable: pane.kind === "extra",
              }))}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
