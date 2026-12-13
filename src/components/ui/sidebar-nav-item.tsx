import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Tooltip } from "./tooltip";

interface SidebarNavItemProps extends Omit<ComponentPropsWithoutRef<typeof Button>, "variant"> {
  label: string;
  icon: ReactNode;
  /** The rail is folded to icons: the label moves to `aria-label` and a tooltip. */
  collapsed?: boolean;
  /** A count or status on the right, shown while the rail is expanded. */
  badge?: ReactNode;
}

/** A rail item: icon, truncated label and a badge; folded, it is a centred icon with a tooltip. */
export function SidebarNavItem({
  label,
  icon,
  collapsed = false,
  badge,
  className,
  ...props
}: SidebarNavItemProps) {
  const item = (
    <Button
      variant="nav"
      aria-label={collapsed ? label : undefined}
      className={cn(collapsed && "justify-center px-0", className)}
      {...props}
    >
      {icon}
      {!collapsed && <span className="min-w-0 flex-1 truncate text-left">{label}</span>}
      {!collapsed && badge}
    </Button>
  );
  return collapsed ? (
    <Tooltip content={label} side="right">
      {item}
    </Tooltip>
  ) : (
    item
  );
}
