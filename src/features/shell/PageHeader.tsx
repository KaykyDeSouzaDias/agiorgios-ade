import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useSidebar } from "./sidebar";

interface PageHeaderProps {
  title: ReactNode;
  /** Status pill or similar, set right after the title. */
  badge?: ReactNode;
  subtitle?: ReactNode;
  /** Buttons on the right; the main action goes last. */
  actions?: ReactNode;
  className?: string;
}

/**
 * The context bar every page of the work card starts with (V2): the rail toggle (chevron), the title and a
 * caption on the left, the page's actions on the right. On a session the open tab fuses into it.
 */
export function PageHeader({ title, badge, subtitle, actions, className }: PageHeaderProps) {
  const { open, toggle } = useSidebar();
  const Icon = open ? ChevronLeft : ChevronRight;
  return (
    <header
      className={cn(
        // Wraps: when the title block (at least the basis below) and the actions no longer fit side by
        // side, the actions drop to a second line at the left instead of being pushed out of reach.
        "flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-edge bg-surface px-2 py-1.5",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 basis-[20rem] items-center gap-2">
        <Tooltip content={t("shell.sessions.toggleRail")}>
          <Button
            variant="chrome"
            aria-label={t("shell.sessions.toggleRail")}
            aria-expanded={open}
            onClick={toggle}
          >
            <Icon aria-hidden="true" size={16} />
          </Button>
        </Tooltip>
        <div className="flex min-w-0 flex-col">
          <div className="flex min-w-0 items-center gap-1">
            <h1 className="min-w-0 truncate text-subheading">{title}</h1>
            {badge && <span className="shrink-0">{badge}</span>}
          </div>
          {subtitle && <div className="min-w-0 text-caption text-fog">{subtitle}</div>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </header>
  );
}
