import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Small 1px-outlined pill (caption size). `brand` is the red accent. */
const pill = cva("inline-flex items-center rounded-pill border px-1 text-caption", {
  variants: {
    tone: {
      neutral: "border-edge-strong bg-canvas text-fog",
      brand: "border-signal text-signal",
    },
  },
  defaultVariants: { tone: "neutral" },
});

type PillTagProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof pill>;

export function PillTag({ tone, className, ...props }: PillTagProps) {
  return <span className={cn(pill({ tone }), className)} {...props} />;
}
