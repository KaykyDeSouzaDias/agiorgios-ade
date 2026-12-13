import * as Menu from "@radix-ui/react-dropdown-menu";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

/** Our skin over Radix's dropdown menu: keyboard navigation, focus return and dismissal come from Radix. */
export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

export function DropdownMenuContent({
  className,
  align = "end",
  sideOffset = 4,
  ...props
}: ComponentPropsWithoutRef<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 flex min-w-[220px] flex-col gap-0.5 rounded-button border border-edge bg-surface p-0.5 shadow-raised",
          className,
        )}
        {...props}
      />
    </Menu.Portal>
  );
}

export function DropdownMenuItem({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Menu.Item>) {
  return (
    <Menu.Item
      className={cn(
        "flex h-4 cursor-pointer select-none items-center gap-1 rounded-sm px-1 text-nav text-ink outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[highlighted]:bg-edge",
        className,
      )}
      {...props}
    />
  );
}

/** An invisible trigger placed at a screen point, so a menu can open where the user right-clicked. */
export function DropdownMenuPoint({ x, y }: { x: number; y: number }) {
  return (
    <Menu.Trigger asChild>
      <span
        aria-hidden="true"
        className="pointer-events-none fixed size-0"
        style={{ left: x, top: y }}
      />
    </Menu.Trigger>
  );
}
