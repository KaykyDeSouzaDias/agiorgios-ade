import { getCurrentWindow } from "@tauri-apps/api/window";

/** Typed wrappers over the native window: the app draws its own title bar (`decorations: false`). */
export const minimizeWindow = () => getCurrentWindow().minimize();
export const toggleMaximizeWindow = () => getCurrentWindow().toggleMaximize();
export const closeWindow = () => getCurrentWindow().close();
/** Closes without asking again: used after the user confirmed leaving with saves still running. */
export const destroyWindow = () => getCurrentWindow().destroy();
/** Runs before the window closes (our X, Alt+F4, the taskbar); `preventDefault` keeps it open. */
export const onCloseRequested = (handler: (event: { preventDefault: () => void }) => void) =>
  getCurrentWindow().onCloseRequested(handler);
