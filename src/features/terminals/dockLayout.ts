import type { SerializedDockview } from "dockview-react";

/** The part of dockview's API the layout needs (narrow, so it can be faked in tests). */
export interface DockApi {
  panels: readonly { id: string }[];
  addPanel: (options: {
    id: string;
    component: string;
    title: string;
    params: { paneId: string };
    position?: { referencePanel: string; direction: "below" };
  }) => unknown;
  fromJSON: (layout: SerializedDockview) => void;
  clear: () => void;
}

export interface DockPane {
  id: string;
  title: string;
}

const key = (sessionId: string) => `agiorgios.layout.${sessionId}`;

/** The arrangement the user left this session in, or null when none was saved (or it is unreadable). */
export function readLayout(sessionId: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key(sessionId)) ?? "null");
  } catch {
    return null;
  }
}

export function writeLayout(sessionId: string, layout: unknown): void {
  try {
    localStorage.setItem(key(sessionId), JSON.stringify(layout));
  } catch {
    // Storage full or blocked: the arrangement just will not come back next time.
  }
}

/** First pane on top, the others stacked below it. */
function defaultLayout(api: DockApi, panes: DockPane[]): void {
  panes.forEach((pane, index) => {
    const previous = panes[index - 1];
    api.addPanel({
      id: pane.id,
      component: "terminal",
      title: pane.title,
      params: { paneId: pane.id },
      position: previous ? { referencePanel: previous.id, direction: "below" } : undefined,
    });
  });
}

/** Puts the panes where the user left them; a saved layout that does not match them is dropped. */
export function applyLayout(api: DockApi, panes: DockPane[], saved: unknown): void {
  if (saved) {
    try {
      api.fromJSON(saved as SerializedDockview);
      const ids = api.panels.map((p) => p.id).sort();
      const wanted = panes.map((p) => p.id).sort();
      if (ids.length === wanted.length && ids.every((id, i) => id === wanted[i])) return;
    } catch {
      // A layout from an older version: fall through to the default.
    }
    api.clear();
  }
  defaultLayout(api, panes);
}
