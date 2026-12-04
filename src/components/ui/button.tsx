import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Flat text buttons, 5px radius. Never filled with a chromatic color. */
const button = cva(
  "inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-button px-3 text-body whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-ink text-canvas",
        ghost: "bg-transparent text-current hover:underline underline-offset-4",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>;

export function Button({ variant, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(button({ variant }), className)} {...props} />;
}
