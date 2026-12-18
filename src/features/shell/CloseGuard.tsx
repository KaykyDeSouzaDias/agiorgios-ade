import { useEffect } from "react";
import { pendingCount, useSaveQueueStore } from "@/features/sessions/saveQueue.store";
import { onCloseRequested } from "@/lib/appWindow";
import { useModalStore } from "./modal.store";

/**
 * The save queue lives in memory, so closing the app interrupts it. While saves are waiting or
 * running, a close request (our X, Alt+F4, the taskbar) is held and the user is asked first.
 */
export function CloseGuard() {
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    try {
      void onCloseRequested((event) => {
        if (pendingCount(useSaveQueueStore.getState().jobs) === 0) return;
        event.preventDefault();
        useModalStore.getState().open({ kind: "quit" });
      })
        .then((stop) => {
          if (disposed) stop();
          else unlisten = stop;
        })
        // No native window (a browser or a test): nothing to guard.
        .catch(() => undefined);
    } catch {
      // `getCurrentWindow` throws outside Tauri.
    }
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  return null;
}
