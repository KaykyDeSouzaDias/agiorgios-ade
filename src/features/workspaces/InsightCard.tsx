import type { LucideIcon } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils";

interface InsightCardProps {
  label: string;
  value: string;
  text: string;
  icon: LucideIcon;
  /** Text color class for the icon: `text-fog` (default), `text-signal` or `text-ok`. */
  iconClass?: string;
}

/** A small local fact on the home screen: label with icon, one big figure, one sentence. */
export function InsightCard({ label, value, text, icon: Icon, iconClass }: InsightCardProps) {
  return (
    <Panel tone="canvas" card className="flex flex-col gap-1 text-left">
      <div className="flex items-center justify-between">
        <p className="text-caption text-fog uppercase">{label}</p>
        <Icon aria-hidden="true" size={16} className={cn("text-fog", iconClass)} />
      </div>
      <p className="text-feature tabular-nums">{value}</p>
      <p className="text-caption text-fog">{text}</p>
    </Panel>
  );
}
