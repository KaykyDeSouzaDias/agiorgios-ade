import * as Primitive from "@radix-ui/react-tabs";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Our skins over Radix's tabs (arrow-key navigation, roving focus, aria wiring). `Tabs` is the root;
 * the three lists are `SegmentedTabs` (a pill track), `UnderlineTabs` (inside a page) and the
 * session strip, which `SessionTabs` builds from `SessionTabList` and `SessionTabTrigger`.
 */
export const Tabs = Primitive.Root;
export const TabsContent = Primitive.Content;

/** Radix activates a tab on pointer down, so a trigger inside a list needs no `onClick`. */
export function SegmentedTabsList({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Primitive.List>) {
  return (
    <Primitive.List
      className={cn(
        "inline-flex gap-0.5 rounded-button border border-edge bg-canvas p-0.5",
        className,
      )}
      {...props}
    />
  );
}

export function SegmentedTabsTrigger({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Primitive.Trigger>) {
  return (
    <Primitive.Trigger
      className={cn(
        "cursor-pointer rounded-sm border border-transparent px-1.5 py-0.5 text-caption text-fog hover:text-ink data-[state=active]:border-edge-strong data-[state=active]:bg-edge data-[state=active]:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function UnderlineTabsList({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Primitive.List>) {
  return (
    <Primitive.List
      className={cn(
        "flex items-center gap-3 overflow-x-auto border-b border-edge bg-surface px-3",
        className,
      )}
      {...props}
    />
  );
}

export function UnderlineTabsTrigger({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Primitive.Trigger>) {
  return (
    <Primitive.Trigger
      className={cn(
        "cursor-pointer whitespace-nowrap border-b-2 border-transparent py-1.5 text-nav text-fog hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 data-[state=active]:border-primary data-[state=active]:text-ink",
        className,
      )}
      {...props}
    />
  );
}

/** The browser-style row fused to the top of the work card: scrolls sideways, no visible bar. */
export function SessionTabList({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Primitive.List>) {
  return (
    <Primitive.List
      className={cn("scrollbar-minimal flex items-stretch overflow-x-auto bg-canvas", className)}
      {...props}
    />
  );
}

/** An open tab shares the card surface and has no bottom border; the others sit on the canvas. */
export function SessionTabTrigger({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof Primitive.Trigger>) {
  return (
    <Primitive.Trigger
      className={cn(
        "cursor-pointer text-caption data-[state=active]:bg-surface data-[state=active]:text-ink data-[state=inactive]:border-b data-[state=inactive]:border-edge data-[state=inactive]:text-fog data-[state=inactive]:hover:bg-edge data-[state=inactive]:hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}
