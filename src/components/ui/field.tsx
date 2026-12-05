import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: ReactNode;
  /** Names the field in monospace: paths, branches, commands. */
  mono?: boolean;
  /** Red border and `aria-invalid`, for a field the validation rejected. */
  invalid?: boolean;
}

/** A labelled text input on the `canvas` surface, 32px high, `rounded-card`. */
export function Field({ label, mono, invalid, className, ...props }: FieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-0.5">
      <label htmlFor={id} className="text-nav">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={invalid || undefined}
        className={cn(
          "h-4 w-full rounded-card border bg-canvas px-1.5 text-ink placeholder:text-fog read-only:text-fog",
          mono ? "text-mono" : "text-nav",
          invalid ? "border-signal" : "border-edge focus:border-edge-strong",
          className,
        )}
        {...props}
      />
    </div>
  );
}
