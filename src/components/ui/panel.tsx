import { createElement, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const TONES = {
  crimson: "bg-crimson text-on-crimson [--surface-ink:var(--on-crimson)]",
  gold: "bg-gold text-on-gold [--surface-ink:var(--on-gold)]",
  steel: "bg-steel text-on-steel [--surface-ink:var(--on-steel)]",
  marble: "bg-marble text-on-marble [--surface-ink:var(--on-marble)]",
  obsidian: "bg-obsidian text-on-obsidian [--surface-ink:var(--on-obsidian)]",
  terminal: "bg-terminal text-on-terminal [--surface-ink:var(--on-terminal)]",
} as const;

export type PanelTone = keyof typeof TONES;
type PanelTag = "div" | "header" | "nav" | "main" | "footer" | "section" | "aside";

interface PanelProps extends HTMLAttributes<HTMLElement> {
  tone: PanelTone;
  as?: PanelTag;
  /** Drop the 25px padding for panels that hold a full-bleed child such as a terminal. */
  flush?: boolean;
}

/** A full-bleed colored tile: flat, 0px radius, 25px padding. Color is the only hierarchy. */
export function Panel({ tone, as = "div", flush = false, className, ...props }: PanelProps) {
  return createElement(as, {
    className: cn(TONES[tone], !flush && "p-panel", className),
    ...props,
  });
}
