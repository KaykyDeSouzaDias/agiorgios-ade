import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 8px-radius controls. Red is the main action; secondary controls sit on `edge` with a Steel Border. */
const button = cva(
  "inline-flex h-4 cursor-pointer items-center justify-center gap-1 rounded-button px-2 text-nav whitespace-nowrap transition-[background-color,border-color,box-shadow,transform] duration-[140ms] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 aria-busy:cursor-wait",
  {
    variants: {
      variant: {
        /** The main action of a screen or dialog: brand red. */
        primary:
          "bg-primary text-on-primary hover:bg-primary-hover hover:shadow-[0_2px_8px_rgba(193,18,31,0.35)] active:bg-primary-hold active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.45)] disabled:border disabled:border-edge disabled:bg-edge disabled:text-fog disabled:opacity-100 disabled:hover:shadow-none",
        secondary:
          "border border-edge-strong bg-edge text-ink hover:border-edge-bright hover:bg-edge-hover active:bg-edge-press",
        /** Same red fill as `primary`; kept for call sites that mean "brand action". */
        brand:
          "bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-hold active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.45)]",
        ghost: "bg-transparent text-fog hover:bg-edge hover:text-ink",
        /** A destructive action that still asks for confirmation: quiet red, solid on hover. */
        "danger-ghost":
          "border border-primary/35 bg-primary/10 text-danger-soft hover:bg-primary hover:text-ink",
        /** Full-width rail item; `aria-current="page"` lifts it onto `edge` with a Steel Border outline. */
        nav: "w-full justify-start border border-transparent bg-transparent text-fog hover:bg-edge hover:text-ink aria-[current=page]:border-edge-strong aria-[current=page]:bg-edge aria-[current=page]:text-ink",
        /** Round 32px icon-only button; give it an aria-label. */
        icon: "w-4 rounded-pill border border-edge bg-canvas px-0 text-fog hover:text-ink",
        /** Square 32px icon button for window chrome and toolbars; give it an aria-label. */
        chrome: "w-4 rounded-button bg-transparent px-0 text-fog hover:bg-edge hover:text-ink",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof button> & {
    /** Render the child element (a link, a menu trigger) with the button's look. */
    asChild?: boolean;
    /** Disables the button and shows a spinner; the width stays put. */
    loading?: boolean;
    leftIcon?: ReactNode;
    rightIcon?: ReactNode;
  };

export function Button({
  variant,
  className,
  type = "button",
  asChild = false,
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(button({ variant }), className);
  if (asChild) {
    return (
      <Slot className={classes} {...props}>
        {children}
      </Slot>
    );
  }
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden="true" size={16} className="animate-spin" /> : leftIcon}
      {children}
      {rightIcon}
    </button>
  );
}
