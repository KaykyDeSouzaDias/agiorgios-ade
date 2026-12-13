import * as Primitive from "@radix-ui/react-switch";
import { useId, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 44×24 toggle: red when on, `edge` with a Steel Border when off. */
export function Switch({ className, ...props }: ComponentPropsWithoutRef<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      className={cn(
        "relative h-3 w-[44px] shrink-0 cursor-pointer rounded-pill border border-edge-strong bg-edge transition-colors duration-[140ms] data-[state=checked]:border-primary data-[state=checked]:bg-primary disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <Primitive.Thumb className="block size-[18px] translate-x-[2px] rounded-pill bg-ink transition-transform duration-[140ms] data-[state=checked]:translate-x-[22px]" />
    </Primitive.Root>
  );
}

interface SwitchRowProps extends Omit<ComponentPropsWithoutRef<typeof Primitive.Root>, "title"> {
  title: ReactNode;
  description?: ReactNode;
}

/** A switch with a title and a description; the whole text is clickable. */
export function SwitchRow({ title, description, ...props }: SwitchRowProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-2">
      <label htmlFor={id} className="flex cursor-pointer flex-col gap-0.5">
        <span className="text-nav">{title}</span>
        {description && <span className="text-caption text-fog">{description}</span>}
      </label>
      <Switch id={id} {...props} />
    </div>
  );
}
