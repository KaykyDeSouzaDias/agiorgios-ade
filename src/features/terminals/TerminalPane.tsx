import { useEffect, useRef } from "react";
import { attachPane } from "./registry";

/** The xterm of one pane, kept alive by the registry, filling its container. */
export function TerminalHost({ paneId, className }: { paneId: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    return element ? attachPane(paneId, element) : undefined;
  }, [paneId]);

  return <div ref={host} className={className} />;
}

interface TerminalPaneProps {
  paneId: string;
  title: string;
  /** "PTY #1": which terminal of the session this is. */
  badge: string;
}

/** A terminal card: a status dot, its title and number, then the terminal. */
export function TerminalPane({ paneId, title, badge }: TerminalPaneProps) {
  return (
    <section
      aria-label={title}
      className="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-card border border-edge bg-canvas"
    >
      <h2 className="flex items-center justify-between gap-1 border-b border-edge px-2 py-1">
        <span className="flex items-center gap-1 text-caption uppercase text-ink">
          <span aria-hidden="true" className="size-1 rounded-pill bg-ok" />
          {title}
        </span>
        <span className="text-mono text-fog">{badge}</span>
      </h2>
      <TerminalHost paneId={paneId} className="min-h-0 p-1" />
    </section>
  );
}
