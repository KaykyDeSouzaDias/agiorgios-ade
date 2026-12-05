import { getCurrentWindow } from "@tauri-apps/api/window";

/** Typed wrappers over the native window: the app draws its own title bar (`decorations: false`). */
export const minimizeWindow = () => getCurrentWindow().minimize();
export const toggleMaximizeWindow = () => getCurrentWindow().toggleMaximize();
export const closeWindow = () => getCurrentWindow().close();
