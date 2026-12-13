import * as Primitive from "@radix-ui/react-select";
import * as Label from "@radix-ui/react-label";
import { Check, ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { fieldClasses } from "./field-styles";

export interface SelectOption {
  value: string;
  label: ReactNode;
}

interface SelectProps {
  label: ReactNode;
  /** The current value; an empty string shows the placeholder. */
  value: string;
  onValueChange: (value: string) => void;
  /** Real choices only: Radix reserves the empty value for "nothing chosen". */
  options: SelectOption[];
  placeholder?: ReactNode;
  mono?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  error?: ReactNode;
}

/** A labelled select on Radix: same states as `Input`, a floating `surface` panel with a red check on the choice. */
export function Select({
  label,
  value,
  onValueChange,
  options,
  placeholder,
  mono,
  invalid,
  disabled,
  error,
}: SelectProps) {
  const id = useId();
  const errorId = useId();
  const bad = invalid || Boolean(error);
  return (
    <div className="flex flex-col gap-0.5">
      <Label.Root htmlFor={id} className="text-nav">
        {label}
      </Label.Root>
      <Primitive.Root value={value} onValueChange={onValueChange} disabled={disabled}>
        <Primitive.Trigger
          id={id}
          data-field=""
          aria-invalid={bad || undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            fieldClasses(bad),
            "flex h-4 items-center justify-between gap-1 text-left data-[state=open]:border-primary data-[state=open]:shadow-[0_0_0_3px_rgba(193,18,31,0.30)] data-[placeholder]:text-fog",
            mono ? "text-mono" : "text-nav",
          )}
        >
          <span className="min-w-0 truncate">
            <Primitive.Value placeholder={placeholder} />
          </span>
          <Primitive.Icon>
            <ChevronDown aria-hidden="true" size={16} className="text-fog" />
          </Primitive.Icon>
        </Primitive.Trigger>
        <Primitive.Portal>
          <Primitive.Content
            position="popper"
            sideOffset={6}
            collisionPadding={8}
            className="z-50 w-[var(--radix-select-trigger-width)] rounded-card border border-edge-strong bg-surface p-0.5 shadow-raised"
          >
            <Primitive.Viewport className="max-h-[260px]">
              {options.map((option) => (
                <Primitive.Item
                  key={option.value}
                  value={option.value}
                  className={cn(
                    "flex h-4 cursor-pointer select-none items-center justify-between gap-1 rounded-sm px-1 text-ink outline-none data-[highlighted]:bg-edge",
                    mono ? "text-mono" : "text-nav",
                  )}
                >
                  <Primitive.ItemText>{option.label}</Primitive.ItemText>
                  <Primitive.ItemIndicator>
                    <Check aria-hidden="true" size={16} className="text-primary" />
                  </Primitive.ItemIndicator>
                </Primitive.Item>
              ))}
            </Primitive.Viewport>
          </Primitive.Content>
        </Primitive.Portal>
      </Primitive.Root>
      {error && (
        <p id={errorId} className="text-caption text-danger-soft">
          {error}
        </p>
      )}
    </div>
  );
}
