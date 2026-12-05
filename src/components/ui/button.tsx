import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** 8px-radius controls. Paper White is the main action; red is reserved for brand and active state. */
const button = cva(
  "inline-flex h-4 cursor-pointer items-center justify-center gap-1 rounded-button px-2 text-nav whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-paper text-on-paper hover:bg-ink disabled:border disabled:border-edge disabled:bg-canvas disabled:text-fog disabled:opacity-100",
        secondary: "border border-edge bg-surface text-ink hover:border-edge-strong",
        brand: "bg-primary text-on-primary hover:bg-signal",
        ghost: "bg-transparent text-current hover:underline underline-offset-4",
        /** Full-width rail item; `aria-current="page"` outlines it in red. */
        nav: "w-full justify-start border border-edge bg-canvas text-ink hover:border-edge-strong aria-[current=page]:border-signal",
        /** Round 32px icon-only button; give it an aria-label. */
        icon: "w-4 rounded-pill border border-edge bg-canvas px-0 text-ink hover:border-edge-strong",
        /** Square 32px icon button for window chrome and toolbars; give it an aria-label. */
        chrome: "w-4 rounded-sm bg-transparent px-0 text-fog hover:bg-edge hover:text-ink",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>;

export function Button({ variant, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(button({ variant }), className)} {...props} />;
}
