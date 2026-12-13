import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A bordered 12px card. `surface` is the work area, `recessed` sits inside it, `highlight` marks focus. */
const card = cva("rounded-card border text-ink", {
  variants: {
    variant: {
      surface: "border-edge bg-surface",
      recessed: "border-edge bg-canvas",
      interactive:
        "cursor-pointer border-edge bg-canvas text-left transition-[border-color,transform] duration-[140ms] hover:border-edge-bright active:scale-[0.99]",
      highlight: "border-primary/40 bg-surface",
    },
  },
  defaultVariants: { variant: "recessed" },
});

type CardProps = HTMLAttributes<HTMLElement> &
  VariantProps<typeof card> & { as?: "div" | "section" | "article" };

export function Card({ variant, as: Tag = "div", className, ...props }: CardProps) {
  return <Tag className={cn(card({ variant }), className)} {...props} />;
}

interface CardHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Actions or a `Tag`, on the right. */
  actions?: ReactNode;
}

export function CardHeader({ title, description, actions }: CardHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-1 px-2 pt-2">
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-nav">{title}</p>
        {description && <p className="text-caption text-fog">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function CardContent({
  size = "md",
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { size?: "md" | "lg" }) {
  return <div className={cn(size === "md" ? "p-2" : "p-3", className)} {...props} />;
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex items-center gap-1 border-t border-edge px-2 py-1", className)}
      {...props}
    />
  );
}
