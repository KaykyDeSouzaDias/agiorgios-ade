import { useEffect, useState } from "react";
import { appMemory } from "@/lib/system";

const MEMORY_REFRESH_MS = 5000;

/** Memory used by the app and its terminals in whole MB; null while unknown. */
export function useAppMemory(): number | null {
  const [megabytes, setMegabytes] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    async function read() {
      try {
        const bytes = await appMemory();
        if (current) setMegabytes(bytes > 0 ? Math.round(bytes / 1_048_576) : null);
      } catch {
        if (current) setMegabytes(null);
      }
    }
    void read();
    const timer = setInterval(() => void read(), MEMORY_REFRESH_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, []);

  return megabytes;
}
