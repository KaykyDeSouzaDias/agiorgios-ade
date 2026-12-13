import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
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

/**
 * Centered dialog over a dimmed window (warm surface, Steel Border), on Radix's dialog: focus is trapped
 * and returned, Escape closes, and the page behind is inert. An `alert` ignores clicks outside.
 */
export function Modal({
  title,
  description,
  variant = "standard",
  onClose,
  children,
  footer,
  widthClass = "max-w-2xl",
}: ModalProps) {
  const alert = variant === "alert";
  /** Radix returns focus only to a Trigger; this dialog has none, so it remembers who opened it. */
  const [opener] = useState(() => document.activeElement);
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-void/70 backdrop-blur-sm" />
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3"
          onMouseDown={(event) => {
            if (!alert && event.target === event.currentTarget) onClose();
          }}
        >
          <Dialog.Content
            role={alert ? "alertdialog" : "dialog"}
            {...(description ? {} : { "aria-describedby": undefined })}
            onInteractOutside={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (opener instanceof HTMLElement) opener.focus();
            }}
            className={cn(
              "w-full rounded-card border bg-surface p-3 text-ink shadow-raised outline-none",
              alert ? "border-primary" : "border-edge-strong",
              widthClass,
            )}
          >
            <header className="mb-2 flex items-start justify-between gap-2 border-b border-edge pb-1.5">
              <div className="flex flex-col gap-0.5">
                <Dialog.Title className="text-subheading">{title}</Dialog.Title>
                {description && (
                  <Dialog.Description asChild>
                    <div className="text-caption text-fog text-pretty">{description}</div>
                  </Dialog.Description>
                )}
              </div>
              {!alert && (
                <Dialog.Close asChild>
                  <Button variant="icon" aria-label={t("ui.modal.close")}>
                    <X aria-hidden="true" size={16} />
                  </Button>
                </Dialog.Close>
              )}
            </header>
            {children}
            {footer && (
              <footer className="mt-2 flex items-center justify-end gap-1 border-t border-edge pt-2">
                {footer}
              </footer>
            )}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
