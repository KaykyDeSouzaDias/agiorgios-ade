import { LayoutGrid, Plus, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SessionTabList, SessionTabTrigger, Tabs } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { useConversationsStore } from "@/features/conversations/conversations.store";
import { mosaicPanes } from "@/features/mosaic/mosaicPanes";
import { selectOwnersState, useJobsStore } from "@/features/terminals/jobStatus.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Session } from "@/lib/store";
import { useModalStore } from "./modal.store";
import { ConversationDot, OwnerDot } from "./JobDot";

/** A tab of the strip: `status` is null for a conversation in a plain folder. */
interface Tab {
  id: string;
  name: string;
  status: Session["status"] | null;
}

/** The box of one tab: it blinks while its terminals have a result the user has not seen. */
function TabFrame({
  owner,
  className,
  children,
}: {
  owner: string;
  className: string;
  children: ReactNode;
}) {
  const job = useJobsStore(selectOwnersState(owner));
  return (
    <div
      className={cn(
        className,
        job === "done" && "tab-news-done text-ink",
        job === "failed" && "tab-news-failed text-ink",
      )}
    >
      {children}
    </div>
  );
}

/**
 * The tabs fused to the top edge of the work card (V2): one per session the user opened, from any workspace;
 * they stay while the user visits Início or a workspace page. The open tab shares the card's surface, so it
 * melts into the page header below; the others sit on the canvas. Filled dot = active, hollow = saved.
 * With nothing to show (no tab, no running terminal) the row is not drawn at all.
 */
export function SessionTabs() {
  const sessions = useSessionsStore((s) => s.sessions);
  const openTabs = useSessionsStore((s) => s.openTabs);
  const selectedId = useSessionsStore((s) => s.selectedId);
  const select = useSessionsStore((s) => s.select);
  const closeTab = useSessionsStore((s) => s.closeTab);
  const setActive = useWorkspacesStore((s) => s.setActive);
  const conversations = useConversationsStore((s) => s.conversations);
  // One strip for both: a session shows its status dot, a conversation in a plain folder a chat icon.
  const tabs = openTabs.flatMap((id): Tab[] => {
    const session = sessions.find((s) => s.id === id);
    if (session) return [{ id, name: session.name, status: session.status }];
    const conversation = conversations.find((c) => c.id === id);
    return conversation ? [{ id, name: conversation.name, status: null }] : [];
  });
  const mosaic = useSessionsStore((s) => s.mosaic);
  const showMosaic = useSessionsStore((s) => s.showMosaic);
  const bySession = useTerminalsStore((s) => s.bySession);
  const running = mosaicPanes(sessions, bySession, openTabs, conversations).length;
  const activeWorkspace = useWorkspacesStore((s) => s.activeId);
  const openModal = useModalStore((s) => s.open);

  if (tabs.length === 0 && running === 0) return null;

  const MOSAIC = "all";
  const value = mosaic ? MOSAIC : (selectedId ?? "");
  const openSession = (id: string) => {
    const session = sessions.find((s) => s.id === id);
    // A conversation belongs to no workspace: opening it leaves the open workspace as it is.
    if (session) setActive(session.workspaceId);
    else if (!conversations.some((c) => c.id === id)) return;
    select(id);
  };
  const onValueChange = (next: string) => (next === MOSAIC ? showMosaic() : openSession(next));

  return (
    <Tabs value={value} onValueChange={onValueChange}>
      <SessionTabList aria-label={t("shell.sessions.label")}>
        {running > 0 && (
          <SessionTabTrigger
            value={MOSAIC}
            onClick={showMosaic}
            className="flex shrink-0 items-center gap-1 border-r border-edge px-2"
          >
            <LayoutGrid
              aria-hidden="true"
              size={14}
              className={mosaic ? "text-primary" : undefined}
            />
            {t("mosaic.tab", { count: running })}
          </SessionTabTrigger>
        )}
        {tabs.map((session) => (
          <TabFrame
            key={session.id}
            owner={session.id}
            className={cn(
              "flex max-w-[220px] shrink-0 items-stretch border-r border-edge",
              session.id === selectedId && !mosaic
                ? "bg-surface text-ink"
                : "border-b text-fog hover:bg-edge hover:text-ink",
            )}
          >
            <SessionTabTrigger
              value={session.id}
              onClick={() => openSession(session.id)}
              className="flex min-w-0 items-center gap-1 border-b-0 bg-transparent py-1 pl-2 pr-1 hover:bg-transparent data-[state=active]:bg-transparent"
            >
              {session.status === null ? (
                <ConversationDot id={session.id} />
              ) : (
                <OwnerDot id={session.id} status={session.status} />
              )}
              <span className="truncate">{session.name}</span>
            </SessionTabTrigger>
            <button
              type="button"
              aria-label={t("shell.sessions.closeTab", { name: session.name })}
              onClick={() => closeTab(session.id)}
              className="flex w-3 shrink-0 cursor-pointer items-center justify-center hover:text-ink"
            >
              <X aria-hidden="true" size={14} />
            </button>
          </TabFrame>
        ))}
        <div className="flex flex-1 items-center border-b border-edge px-0.5">
          <Tooltip content={t("shell.sessions.new")}>
            <Button
              variant="chrome"
              className="size-3 w-3"
              aria-label={t("shell.sessions.new")}
              disabled={activeWorkspace === null}
              onClick={() =>
                activeWorkspace && openModal({ kind: "newSession", workspaceId: activeWorkspace })
              }
            >
              <Plus aria-hidden="true" size={16} />
            </Button>
          </Tooltip>
        </div>
      </SessionTabList>
    </Tabs>
  );
}
