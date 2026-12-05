import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { SessionTabs } from "./SessionTabs";

interface SessionStripProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

/** Top of the work card: the rail toggle, then the session tabs (none yet) with no gap between them. */
export function SessionStrip({ sidebarOpen, onToggleSidebar }: SessionStripProps) {
  const Icon = sidebarOpen ? PanelLeftClose : PanelLeftOpen;
  return (
    <div className="flex min-h-5 items-stretch border-b border-edge bg-surface">
      <Button
        variant="chrome"
        className="h-auto w-5 shrink-0 rounded-none border-r border-edge"
        aria-label={t("shell.sessions.toggleRail")}
        aria-expanded={sidebarOpen}
        onClick={onToggleSidebar}
      >
        <Icon aria-hidden="true" size={16} />
      </Button>
      <div
        role="tablist"
        aria-label={t("shell.sessions.label")}
        className="scrollbar-minimal flex items-stretch overflow-x-auto"
      >
        <SessionTabs />
      </div>
    </div>
  );
}
