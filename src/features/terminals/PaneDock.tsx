import {
  DockviewReact,
  type DockviewApi,
  type IDockviewPanelHeaderProps,
  type IDockviewPanelProps,
} from "dockview-react";
import "dockview-react/dist/styles/dockview.css";
import { X } from "lucide-react";
import { createContext, useContext, useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { applyLayout, readLayout, syncPanes, writeLayout, type DockPane } from "./dockLayout";
import { TerminalHost } from "./TerminalPane";

/** Set by docks whose panels belong to other sessions: opens the session of a pane. */
const OpenPane = createContext<((paneId: string) => void) | null>(null);

/** Set by docks whose panels can be closed one by one. */
const ClosePane = createContext<((paneId: string) => void) | null>(null);

/** The gap between cards, in px (the theme draws it, so cards are never flush). */
const CARD_GAP = 8;
const THEME = { name: "agiorgios", className: "dockview-theme-agiorgios", gap: CARD_GAP };

function TerminalPanel({ params }: IDockviewPanelProps<{ paneId: string; subtitle?: string }>) {
  const open = useContext(OpenPane);
  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)]">
      {open ? (
        <button
          type="button"
          title={t("mosaic.open", { name: params.subtitle ?? "" })}
          onClick={() => open(params.paneId)}
          className="truncate border-b border-edge bg-surface px-1.5 py-0.5 text-left text-mono text-fog hover:text-ink"
        >
          {params.subtitle}
        </button>
      ) : (
        <span />
      )}
      <TerminalHost paneId={params.paneId} className="min-h-0 p-1" />
    </div>
  );
}

/** The card header of a terminal: status dot, label, number. Dragging it moves the whole card. */
function CardHeader({
  api,
  params,
}: IDockviewPanelHeaderProps<{ badge?: string; closable?: boolean; paneId?: string }>) {
  const close = useContext(ClosePane);
  const paneId = params.paneId;
  return (
    <div className="flex h-full min-w-0 flex-1 items-center justify-between gap-1 px-2">
      <span className="flex min-w-0 items-center gap-1 text-caption uppercase text-ink">
        <span aria-hidden="true" className="size-1 shrink-0 rounded-pill bg-ok" />
        <span className="truncate">{api.title}</span>
      </span>
      {params.badge && (
        <span className="shrink-0 text-mono normal-case text-fog">{params.badge}</span>
      )}
      {params.closable && close && paneId && (
        <button
          type="button"
          aria-label={t("sessions.page.closePane")}
          title={t("sessions.page.closePane")}
          // Pressing it must not start dragging the card.
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => close(paneId)}
          className="shrink-0 rounded-sm p-0.5 text-fog hover:text-ink"
        >
          <X aria-hidden="true" size={14} />
        </button>
      )}
    </div>
  );
}

const components = { terminal: TerminalPanel };

/** One terminal per card: dropping a card onto the middle of another (which would make tabs) is refused. */
function refuseStacking(event: { position: string; preventDefault: () => void }) {
  if (event.position === "center") event.preventDefault();
}

interface PaneDockProps {
  /** Names the saved arrangement: a session id, or "mosaic". */
  layoutName: string;
  panes: DockPane[];
  /** Panels per row in the default arrangement (1 stacks them). */
  columns?: number;
  /** Shows each panel's subtitle as a button that opens the pane's session. */
  onOpenPane?: (paneId: string) => void;
  /** Called by the close button of a closable pane. */
  onClosePane?: (paneId: string) => void;
}

/**
 * Terminals as dockable panels: drag a tab to split or stack it anywhere, drag the line between two
 * panels to resize them. The arrangement is remembered by `layoutName`; panes may come and go.
 */
export function PaneDock({
  layoutName,
  panes,
  columns = 1,
  onOpenPane,
  onClosePane,
}: PaneDockProps) {
  const [api, setApi] = useState<DockviewApi | null>(null);

  useEffect(() => {
    if (api) syncPanes(api, panes, columns);
  }, [api, panes, columns]);

  return (
    <OpenPane.Provider value={onOpenPane ?? null}>
      <ClosePane.Provider value={onClosePane ?? null}>
        <DockviewReact
          className="h-full min-h-0 min-w-0"
          theme={THEME}
          components={components}
          defaultTabComponent={CardHeader}
          singleTabMode="fullwidth"
          disableFloatingGroups
          onWillDrop={refuseStacking}
          onReady={({ api: ready }) => {
            applyLayout(ready, panes, readLayout(layoutName), columns);
            ready.onDidLayoutChange(() => writeLayout(layoutName, ready.toJSON()));
            setApi(ready);
          }}
        />
      </ClosePane.Provider>
    </OpenPane.Provider>
  );
}
