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
