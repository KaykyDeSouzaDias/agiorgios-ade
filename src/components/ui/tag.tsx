import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import type { HTMLAttributes } from "react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Small 1px-outlined tag (caption size) for status and metadata. */
const tag = cva("inline-flex items-center gap-0.5 rounded-button border px-1 text-caption", {
  variants: {
    tone: {
      neutral: "border-edge bg-canvas text-fog",
      success: "border-ok/25 bg-ok/10 text-ok",
      warning: "border-warn/25 bg-warn/10 text-warn",
      danger: "border-primary/35 bg-primary/15 text-danger-soft",
      /** Counts and shortcuts. */
      mono: "border-edge-strong bg-edge font-mono text-ink",
    },
  },
  defaultVariants: { tone: "neutral" },
});

const DOT: Record<NonNullable<VariantProps<typeof tag>["tone"]>, string> = {
  neutral: "bg-fog",
  success: "bg-ok",
  warning: "bg-warn",
  danger: "bg-danger",
  mono: "bg-ink",
};

type TagProps = HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof tag> & {
    /** A 6px dot in the tone's colour. */
    dot?: boolean;
    /** Adds a remove button; the tag stays a span. */
    onRemove?: () => void;
  };

export function Tag({ tone, dot, onRemove, className, children, ...props }: TagProps) {
  return (
    <span className={cn(tag({ tone }), className)} {...props}>
      {dot && (
        <span aria-hidden="true" className={cn("size-1 rounded-pill", DOT[tone ?? "neutral"])} />
      )}
      {children}
      {onRemove && (
        <button
          type="button"
          aria-label={t("ui.tag.remove")}
          onClick={onRemove}
          className="cursor-pointer hover:text-ink"
        >
          <X aria-hidden="true" size={12} />
        </button>
      )}
    </span>
  );
}
