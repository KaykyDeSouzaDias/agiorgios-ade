import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { watchActivity } from "@/features/insights/watchActivity";
import { watchJobs } from "@/features/terminals/jobWatch";
import { cn } from "@/lib/utils";
import { SidebarContext } from "./sidebar";
import { QueueToasts } from "./QueueToasts";
import { SessionTabs } from "./SessionTabs";
import { StatusBar } from "./StatusBar";
import { TitleBar } from "./TitleBar";
import { WorkspaceRail } from "./WorkspaceRail";

interface AppShellProps {
  children: ReactNode;
}

/**
 * App shell (docs/design-system.md, V2): the title bar, the rail and the status bar sit on the warm
 * canvas with no borders; the work area is one rounded card with the session tabs fused to its top edge.
 * The rail is 224px and collapses to a 56px icon column from the chevron in each page header.
 */
export function AppShell({ children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const sidebar = useMemo(
    () => ({ open: sidebarOpen, toggle: () => setSidebarOpen((open) => !open) }),
    [sidebarOpen],
  );

  useEffect(() => watchJobs(), []);
  useEffect(() => watchActivity(), []);

  return (
    <SidebarContext.Provider value={sidebar}>
      <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto] bg-canvas text-ink">
        <TitleBar />

        <div
          className={cn(
            "grid min-h-0 gap-1 px-1.5 pb-0.5",
            sidebarOpen ? "grid-cols-[224px_minmax(0,1fr)]" : "grid-cols-[56px_minmax(0,1fr)]",
          )}
        >
          <WorkspaceRail collapsed={!sidebarOpen} />
          <Panel
            as="main"
            tone="surface"
            card
            flush
            className="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden"
          >
            <SessionTabs />
            <div className="scrollbar-minimal min-h-0 overflow-x-hidden overflow-y-auto">
              {children}
            </div>
          </Panel>
        </div>

        <StatusBar />
        <QueueToasts />
      </div>
    </SidebarContext.Provider>
  );
}
