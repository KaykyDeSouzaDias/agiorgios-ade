import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface ToastProps {
  tone?: "success" | "danger";
  children: ReactNode;
  onDismiss: () => void;
  /** Milliseconds before it dismisses itself; 0 keeps it until the user closes it. */
  duration?: number;
}

/** A short notice in the corner of the window. Announced politely; closes itself or by its X. */
export function Toast({ tone = "success", children, onDismiss, duration = 6000 }: ToastProps) {
  // Read through a ref so a parent re-render with a new callback does not restart the countdown.
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });
  useEffect(() => {
    if (duration === 0) return;
    const timer = setTimeout(() => dismiss.current(), duration);
    return () => clearTimeout(timer);
  }, [duration]);

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "pointer-events-auto flex w-[320px] items-start gap-1 rounded-button border bg-surface p-1.5 text-nav shadow-raised",
        tone === "danger" ? "border-danger" : "border-edge-strong",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-1 shrink-0 rounded-pill",
          tone === "danger" ? "bg-danger" : "bg-ok",
        )}
      />
      <div className="min-w-0 flex-1">{children}</div>
      <button
        type="button"
        aria-label={t("sessions.queue.dismiss")}
        onClick={onDismiss}
        className="cursor-pointer text-fog hover:text-ink"
      >
        <X aria-hidden="true" size={14} />
      </button>
    </div>
  );
}
