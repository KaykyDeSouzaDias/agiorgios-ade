import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { useEffect, useRef } from "react";
import { terminalTheme } from "@/lib/terminalTheme";
import { killPty, onPtyData, resizePty, spawnPty, writePty } from "@/lib/pty";

interface TerminalPaneProps {
  cwd?: string;
}

/** One real terminal: xterm.js on the front, a PTY on the Rust side. */
export function TerminalPane({ cwd }: TerminalPaneProps) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;

    const term = new Terminal({
      fontFamily: '"JetBrains Mono", Consolas, monospace',
      fontSize: 13,
      cursorBlink: true,
      theme: terminalTheme,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(element);
    fit.fit();

    let ptyId: string | null = null;
    const lifecycle = { disposed: false };
    let unlisten: (() => void) | null = null;

    void (async () => {
      const id = await spawnPty({ cwd, cols: term.cols, rows: term.rows });
      if (lifecycle.disposed) {
        void killPty(id);
        return;
      }
      ptyId = id;
      unlisten = await onPtyData(id, (data) => term.write(data));
      term.onData((data) => void writePty(id, data));
      term.onResize(({ cols, rows }) => void resizePty(id, cols, rows));
    })();

    const observer = new ResizeObserver(() => fit.fit());
    observer.observe(element);

    return () => {
      lifecycle.disposed = true;
      observer.disconnect();
      unlisten?.();
      if (ptyId) void killPty(ptyId);
      term.dispose();
    };
  }, [cwd]);

  return <div ref={host} className="h-full w-full" />;
}
