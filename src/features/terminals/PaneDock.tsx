import { DockviewReact, type DockviewReadyEvent, type IDockviewPanelProps } from "dockview-react";
import "dockview-react/dist/styles/dockview.css";
import { applyLayout, readLayout, writeLayout, type DockPane } from "./dockLayout";
import { TerminalHost } from "./TerminalPane";

function TerminalPanel({ params }: IDockviewPanelProps<{ paneId: string }>) {
  return <TerminalHost paneId={params.paneId} className="h-full min-h-0 p-1" />;
}

const components = { terminal: TerminalPanel };

/**
 * The session's terminals as dockable panels: drag a tab to split or stack it anywhere, drag the
 * line between two panels to resize them. The arrangement is remembered per session.
 */
export function PaneDock({ sessionId, panes }: { sessionId: string; panes: DockPane[] }) {
  function onReady({ api }: DockviewReadyEvent) {
    applyLayout(api, panes, readLayout(sessionId));
    api.onDidLayoutChange(() => writeLayout(sessionId, api.toJSON()));
  }

  return (
    <DockviewReact
      className="dockview-theme-agiorgios h-full min-h-0 min-w-0"
      components={components}
      onReady={onReady}
    />
  );
}
