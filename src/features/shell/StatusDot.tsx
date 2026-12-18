import type { Session } from "@/lib/store";
import { cn } from "@/lib/utils";

/** The dot before a session's name in the rail and the tabs: filled = active, hollow = saved. */
export function StatusDot({ status }: { status: Session["status"] }) {
  return (
    <span
      aria-hidden="true"
      data-status={status}
      className={cn(
        "size-1 shrink-0 rounded-pill",
        status === "active" ? "bg-ok" : "border border-fog",
      )}
    />
  );
}
