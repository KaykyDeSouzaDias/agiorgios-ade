import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "./button";

interface ModalProps {
  title: string;
  description?: ReactNode;
  /** `alert` is for destructive confirmations: red border, no backdrop dismiss. */
  variant?: "standard" | "alert";
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  /** Tailwind max-width class; the standard modal is `max-w-2xl`. */
  widthClass?: string;
}

/** Centered dialog over a dimmed window. Escape closes it; focus moves in and returns on close. */
export function Modal({
  title,
  description,
  variant = "standard",
  onClose,
  children,
  footer,
  widthClass = "max-w-2xl",
}: ModalProps) {
  const titleId = useId();
  const bodyId = useId();
  const box = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const alert = variant === "alert";

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement;
    box.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-void/70 p-3"
      onMouseDown={(event) => {
        if (!alert && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={box}
        tabIndex={-1}
        role={alert ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? bodyId : undefined}
        className={cn(
          "w-full rounded-card border bg-surface p-3 text-ink shadow-raised outline-none",
          alert ? "border-signal" : "border-edge-strong",
          widthClass,
        )}
      >
        <header className="mb-2 flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h1 id={titleId} className="text-feature">
              {title}
            </h1>
            {description && (
              <div id={bodyId} className="text-body text-fog text-pretty">
                {description}
              </div>
            )}
          </div>
          {!alert && (
            <Button variant="icon" aria-label={t("ui.modal.close")} onClick={onClose}>
              <X aria-hidden="true" size={16} />
            </Button>
          )}
        </header>
        {children}
        {footer && (
          <footer className="mt-2 flex items-center justify-end gap-1 border-t border-edge pt-2">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
