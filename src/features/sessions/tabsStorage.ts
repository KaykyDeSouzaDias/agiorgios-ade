const KEY = "agiorgios.tabs";

/** What the strip remembers between runs of the app: only references to sessions, never their content. */
export interface SavedTabs {
  openTabs: string[];
  selectedId: string | null;
}

/** The tabs saved by the last run, or none when nothing (or something unreadable) was stored. */
export function readTabs(): SavedTabs {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (typeof raw !== "object" || raw === null) return { openTabs: [], selectedId: null };
    const { openTabs, selectedId } = raw as Partial<SavedTabs>;
    return {
      openTabs: Array.isArray(openTabs) ? openTabs.filter((id) => typeof id === "string") : [],
      selectedId: typeof selectedId === "string" ? selectedId : null,
    };
  } catch {
    return { openTabs: [], selectedId: null };
  }
}

export function writeTabs(tabs: SavedTabs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(tabs));
  } catch {
    // Storage full or blocked: the tabs just will not come back next time.
  }
}
