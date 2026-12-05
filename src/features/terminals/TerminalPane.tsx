import { useEffect, useRef } from "react";
import { attachPane } from "./registry";

interface TerminalPaneProps {
  paneId: string;
  title: string;
}

/** A framed terminal: its title, then the xterm kept alive by the registry. */
export function TerminalPane({ paneId, title }: TerminalPaneProps) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    return element ? attachPane(paneId, element) : undefined;
  }, [paneId]);

  return (
    <section
      aria-label={title}
      className="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] border-edge bg-void [&:not(:first-child)]:border-l"
    >
      <h2 className="border-b border-edge bg-surface px-1.5 py-0.5 text-caption text-fog">
        {title}
      </h2>
      <div ref={host} className="min-h-0 p-0.5" />
    </section>
  );
}
