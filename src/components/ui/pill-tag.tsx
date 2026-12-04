import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** The only 9999px shape in the system: a bold micro-label with a 1px outline in the surface text color. */
export function PillTag({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-pill border border-current px-2 text-body font-bold uppercase",
        className,
      )}
      {...props}
    />
  );
}
