import { createContext, useContext } from "react";

interface SidebarState {
  open: boolean;
  toggle: () => void;
}

/** Whether the rail is expanded (224px) or collapsed to icons (56px); the page headers hold its toggle. */
export const SidebarContext = createContext<SidebarState>({ open: true, toggle: () => {} });

export function useSidebar(): SidebarState {
  return useContext(SidebarContext);
}
