import { check } from "@tauri-apps/plugin-updater";

/** A newer version published on GitHub Releases, signed with the project's updater key. */
export interface AvailableUpdate {
  version: string;
  notes: string | null;
  /** Downloads and runs the installer. On Windows the app exits when the installer starts. */
  install: () => Promise<void>;
}

/**
 * Asks the endpoint fixed in `tauri.conf.json` whether a newer version exists. The frontend cannot pick
 * the URL. Resolves to null when the app is up to date; rejects when the check or signature fails.
 */
export async function checkForUpdate(): Promise<AvailableUpdate | null> {
  const update = await check();
  if (!update) return null;
  return {
    version: update.version,
    notes: update.body ?? null,
    install: () => update.downloadAndInstall(),
  };
}
