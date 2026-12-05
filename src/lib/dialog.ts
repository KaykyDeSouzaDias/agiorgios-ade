import { open } from "@tauri-apps/plugin-dialog";

/** Opens the native folder picker; resolves to the chosen path, or null when the user cancels. */
export async function pickFolder(title?: string): Promise<string | null> {
  const picked = await open({ directory: true, multiple: false, title });
  return typeof picked === "string" ? picked : null;
}
