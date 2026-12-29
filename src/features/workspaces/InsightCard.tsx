import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface InsightCardProps {
  label: string;
  value: string;
  text: string;
  icon: LucideIcon;
  /** Text color class for the icon: `text-fog` (default), `text-signal` or `text-ok`. */
  iconClass?: string;
  /** A control under the sentence, for a fact the user can act on. */
  action?: ReactNode;
}

/** A small local fact on the home screen: label with icon, one big figure, one sentence. */
export function InsightCard({
  label,
  value,
  text,
  icon: Icon,
  iconClass,
  action,
}: InsightCardProps) {
  return (
    <Card className="flex flex-col gap-0.5 p-2 text-left">
      <div className="flex items-center justify-between">
        <p className="text-caption text-fog uppercase">{label}</p>
        <Icon aria-hidden="true" size={16} className={cn("text-fog", iconClass)} />
      </div>
      <p className="text-section tabular-nums">{value}</p>
      <p className="text-caption text-fog">{text}</p>
      {action && <div>{action}</div>}
    </Card>
  );
}
