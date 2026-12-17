import type { IDockviewPanel, SerializedDockview } from "dockview-react";

/** The part of dockview's API the layout needs (narrow, so it can be faked in tests). */
export interface DockApi {
  panels: readonly IDockviewPanel[];
  groups: readonly { panels: readonly unknown[] }[];
  addPanel: (options: {
    id: string;
    component: string;
    title: string;
    params: PaneParams;
    position?: { referencePanel: string; direction: "below" | "right" };
  }) => unknown;
  removePanel: (panel: IDockviewPanel) => void;
  fromJSON: (layout: SerializedDockview) => void;
  clear: () => void;
}

/** What a terminal card's header shows besides its title. */
interface PaneParams {
  paneId: string;
  subtitle?: string;
  /** "PTY #1", on the right of the header. */
  badge?: string;
  /** "--resume <id>", beside the title. */
  resume?: string;
  closable?: boolean;
}

export interface DockPane {
  id: string;
  title: string;
  /** A second line for the panel (the mosaic shows the branch). */
  subtitle?: string;
  /** Small mono text on the right of the card header ("PTY #1"). */
  badge?: string;
  /** The Claude Code conversation in this terminal, shown as `--resume <id>` beside the title. */
  resume?: string;
  /** Shows a close button on the card header. */
  closable?: boolean;
}

const key = (name: string) => `agiorgios.layout.${name}`;

/** The arrangement the user left this dock in, or null when none was saved (or it is unreadable). */
export function readLayout(name: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key(name)) ?? "null");
  } catch {
    return null;
  }
}

type LayoutListener = (name: string) => void;
const layoutListeners = new Set<LayoutListener>();

/** Calls `listener` with the dock's name each time the user's arrangement is written. Returns the unsubscribe. */
export function onLayoutWritten(listener: LayoutListener): () => void {
  layoutListeners.add(listener);
  return () => layoutListeners.delete(listener);
}

export function writeLayout(name: string, layout: unknown): void {
  try {
    localStorage.setItem(key(name), JSON.stringify(layout));
  } catch {
    // Storage full or blocked: the arrangement just will not come back next time.
  }
  layoutListeners.forEach((listener) => listener(name));
}

/** Where the pane at `index` goes in the default grid, `columns` wide (one column stacks them). */
function position(panes: DockPane[], index: number, columns: number) {
  const before = (n: number) => panes[index - n]?.id;
  if (index === 0) return undefined;
  const reference = index < columns ? before(1) : before(columns);
  if (!reference) return undefined;
  return {
    referencePanel: reference,
    direction: index < columns ? ("right" as const) : ("below" as const),
  };
}

function paramsOf(pane: DockPane): PaneParams {
  return {
    paneId: pane.id,
    subtitle: pane.subtitle,
    badge: pane.badge,
    resume: pane.resume,
    closable: pane.closable,
  };
}

/**
 * Makes the dock hold exactly these panes: a pane that is gone closes its panel, a new one is placed
 * by the default grid. Panels already there keep their place.
 */
export function syncPanes(api: DockApi, panes: DockPane[], columns: number): void {
  const wanted = new Set(panes.map((p) => p.id));
  api.panels.filter((panel) => !wanted.has(panel.id)).forEach((panel) => api.removePanel(panel));
  const present = new Set(api.panels.map((p) => p.id));
  panes.forEach((pane, index) => {
    if (present.has(pane.id)) {
      // A title or conversation that arrived after the panel was made.
      api.panels.find((p) => p.id === pane.id)?.api.updateParameters(paramsOf(pane));
      return;
    }
    api.addPanel({
      id: pane.id,
      component: "terminal",
      title: pane.title,
      params: paramsOf(pane),
      position: position(panes, index, columns),
    });
  });
}

/** Puts the panes where the user left them (or in the default grid), then makes the dock match them. */
export function applyLayout(
  api: DockApi,
  panes: DockPane[],
  saved: unknown,
  columns: number,
): void {
  if (saved) {
    try {
      api.fromJSON(saved as SerializedDockview);
      // One terminal per card: an arrangement saved with stacked tabs is not kept.
      if (api.groups.some((group) => group.panels.length > 1)) throw new Error("stacked");
    } catch {
      // A layout from an older version: start from the default.
      api.clear();
    }
  }
  syncPanes(api, panes, columns);
}
