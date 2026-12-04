import { useId } from "react";
import { cn } from "@/lib/utils";

/** Greek-key (meander) divider: a thin repeating SVG line in the surface text color. Decorative only. */
export function Divider({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden="true" focusable="false" className={cn("h-2 w-full text-current", className)}>
      <defs>
        <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 11V1H11V8H4V4H7" fill="none" stroke="currentColor" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
