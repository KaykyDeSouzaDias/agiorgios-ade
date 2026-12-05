import { createElement, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const TONES = {
  void: "bg-void",
  canvas: "bg-canvas",
  surface: "bg-surface",
} as const;

type PanelTone = keyof typeof TONES;
type PanelTag = "div" | "header" | "nav" | "main" | "footer" | "section" | "aside";

interface PanelProps extends HTMLAttributes<HTMLElement> {
  tone: PanelTone;
  as?: PanelTag;
  /** Make it a card: 1px `edge` border and 10px radius. Without it the panel is flush with its neighbours. */
  card?: boolean;
  /** Drop the 16px padding for panels that hold a full-bleed child such as a terminal. */
  flush?: boolean;
}

/** A layered dark surface with light text and 16px padding. Borders between flush panels come from the layout. */
export function Panel({
  tone,
  as = "div",
  card = false,
  flush = false,
  className,
  ...props
}: PanelProps) {
  return createElement(as, {
    className: cn(
      TONES[tone],
      "text-ink",
      card && "rounded-card border border-edge",
      !flush && "p-2",
      className,
    ),
    ...props,
  });
}
