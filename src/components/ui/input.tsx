import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { fieldClasses } from "./field-styles";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Monospace for paths, branches and commands. */
  mono?: boolean;
  /** Red border and `aria-invalid`, for a value the validation rejected. */
  invalid?: boolean;
  leftIcon?: ReactNode;
  /** A control on the right: clear, show password. */
  rightAction?: ReactNode;
}

/** The text input of the design system, 32px high. Use `Field` when it needs a label. */
export function Input({ mono, invalid, leftIcon, rightAction, className, ...props }: InputProps) {
  const input = (
    <input
      data-field=""
      aria-invalid={invalid || undefined}
      className={cn(
        fieldClasses(invalid),
        "h-4",
        mono ? "text-mono" : "text-nav",
        leftIcon && "pl-4",
        rightAction && "pr-4",
        className,
      )}
      {...props}
    />
  );
  if (!leftIcon && !rightAction) return input;
  return (
    <div className="relative w-full">
      {leftIcon && (
        <span className="pointer-events-none absolute inset-y-0 left-1.5 flex items-center text-fog">
          {leftIcon}
        </span>
      )}
      {input}
      {rightAction && (
        <span className="absolute inset-y-0 right-1 flex items-center text-fog">{rightAction}</span>
      )}
    </div>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  mono?: boolean;
  invalid?: boolean;
}

export function Textarea({ mono, invalid, className, ...props }: TextareaProps) {
  return (
    <textarea
      data-field=""
      aria-invalid={invalid || undefined}
      className={cn(
        fieldClasses(invalid),
        "min-h-[68px] resize-y py-1",
        mono ? "text-mono" : "text-nav",
        className,
      )}
      {...props}
    />
  );
}
