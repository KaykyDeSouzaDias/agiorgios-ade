import * as Primitive from "@radix-ui/react-tooltip";
import type { ReactElement, ReactNode } from "react";

interface TooltipProps {
  /** What the control does. Required on every icon-only button. */
  content: ReactNode;
  /** A keyboard shortcut, shown as a mono badge beside the text. */
  shortcut?: string;
  /** The one element that triggers it. */
  children: ReactElement;
  side?: "top" | "right" | "bottom" | "left";
}

/** Our skin over Radix's tooltip: 250ms delay, warm surface, Steel Border. Wraps its own provider so it works anywhere. */
export function Tooltip({ content, shortcut, children, side = "bottom" }: TooltipProps) {
  return (
    <Primitive.Provider delayDuration={250} skipDelayDuration={150}>
      <Primitive.Root>
        <Primitive.Trigger asChild>{children}</Primitive.Trigger>
        <Primitive.Portal>
          <Primitive.Content
            side={side}
            sideOffset={6}
            collisionPadding={8}
            className="z-50 flex items-center gap-1 rounded-sm border border-edge-strong bg-surface px-1 py-0.5 text-caption text-ink shadow-raised"
          >
            {content}
            {shortcut && (
              <kbd className="rounded-sm border border-edge-strong bg-edge px-0.5 text-mono text-fog">
                {shortcut}
              </kbd>
            )}
          </Primitive.Content>
        </Primitive.Portal>
      </Primitive.Root>
    </Primitive.Provider>
  );
}
