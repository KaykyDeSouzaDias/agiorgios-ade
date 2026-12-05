import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  label: ReactNode;
  mono?: boolean;
}

/** A labelled native select, styled like {@link Field}. Options go in as children. */
export function SelectField({ label, mono, className, children, ...props }: SelectFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-0.5">
      <label htmlFor={id} className="text-nav">
        {label}
      </label>
      <select
        id={id}
        className={cn(
          "h-4 w-full rounded-card border border-edge bg-canvas px-1 text-ink focus:border-edge-strong disabled:text-fog",
          mono ? "text-mono" : "text-nav",
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
