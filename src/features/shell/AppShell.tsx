import { useState, type ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { SessionStrip } from "./SessionStrip";
import { StatusBar } from "./StatusBar";
import { TitleBar } from "./TitleBar";
import { WorkspaceRail } from "./WorkspaceRail";

interface AppShellProps {
  children: ReactNode;
  /** Terminals running now, shown in the status bar. */
  activeTerminals?: number;
}

/**
 * App shell (docs/design-system.md): a flush title bar, 240px rail and status bar around one card.
 * The card holds the session strip and the work area; it keeps 8px of canvas around it. The rail can
 * be collapsed from the strip, giving the card the full width.
 */
export function AppShell({ children, activeTerminals = 0 }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto] bg-canvas text-ink">
      <TitleBar />

      <div
        className={cn(
          "grid min-h-0",
          sidebarOpen ? "grid-cols-[240px_minmax(0,1fr)]" : "grid-cols-1",
        )}
      >
        {sidebarOpen && <WorkspaceRail />}
        <div className="grid min-h-0 min-w-0 bg-canvas p-1">
          <Panel
            as="main"
            tone="void"
            card
            flush
            className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden"
          >
            <SessionStrip
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen((open) => !open)}
            />
            <div className="scrollbar-minimal min-h-0 overflow-x-hidden overflow-y-auto">
              {children}
            </div>
          </Panel>
        </div>
      </div>

      <StatusBar activeTerminals={activeTerminals} />
    </div>
  );
}
