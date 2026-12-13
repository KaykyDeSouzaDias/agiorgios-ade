import * as Label from "@radix-ui/react-label";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Input } from "./input";

interface FieldProps extends Omit<ComponentProps<typeof Input>, "id"> {
  label: ReactNode;
  /** Shown under the input in red when `invalid`. */
  error?: ReactNode;
}

/** A labelled `Input` (Radix label, so a click on the text focuses the input). */
export function Field({ label, error, invalid, ...props }: FieldProps) {
  const id = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-0.5">
      <Label.Root htmlFor={id} className="text-nav">
        {label}
      </Label.Root>
      <Input
        id={id}
        invalid={invalid || Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...props}
      />
      {error && (
        <p id={errorId} className="text-caption text-danger-soft">
          {error}
        </p>
      )}
    </div>
  );
}
