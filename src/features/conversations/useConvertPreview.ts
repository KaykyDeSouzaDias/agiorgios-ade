import { useEffect, useState } from "react";
import { conversationConvertPreview, type ConvertPreview } from "@/lib/conversationConvert";
import { isFunnelError } from "@/lib/funnel";
import { describeFunnelError } from "@/lib/funnelErrors";

interface Found {
  id: string;
  preview: ConvertPreview | null;
  error: string | null;
}

/** What the "Move to a session" dialog needs to know about the folder's repository, read once. */
export function useConvertPreview(conversationId: string): {
  preview: ConvertPreview | null;
  error: string | null;
} {
  const [found, setFound] = useState<Found | null>(null);

  useEffect(() => {
    let current = true;
    conversationConvertPreview(conversationId)
      .then((preview) => current && setFound({ id: conversationId, preview, error: null }))
      .catch((failure: unknown) => {
        const error = isFunnelError(failure) ? describeFunnelError(failure) : String(failure);
        if (current) setFound({ id: conversationId, preview: null, error });
      });
    return () => {
      current = false;
    };
  }, [conversationId]);

  const settled = found?.id === conversationId ? found : null;
  return { preview: settled?.preview ?? null, error: settled?.error ?? null };
}
