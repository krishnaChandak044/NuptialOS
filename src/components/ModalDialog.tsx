"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  dirty?: boolean;
}

/**
 * Native <dialog> modal wrapper following Modern Web Guidance:
 * - No redundant role="dialog" or aria-modal
 * - Built-in Esc/top-layer/focus-return via showModal()
 * - Pointer light-dismiss fallback for browsers lacking closedby="any"
 */
export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  dirty = false,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = "";
    onClose();
  };

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    if (dirty) {
      const confirmed = window.confirm(
        "Discard unsaved changes and close this dialog?"
      );
      if (!confirmed) {
        e.preventDefault();
      }
    }
  };

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: dirty ? "closerequest" : "any" } as Record<
        string,
        string
      >)}
      onClose={handleClose}
      onCancel={handleCancel}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutside(e);
      }}
      onPointerUp={(e) => {
        if (!dirty && pressedOutsideRef.current && isOutside(e)) {
          dialogRef.current?.close();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div className="flex flex-col max-h-[88dvh]">
        <header className="flex items-start justify-between gap-4 border-b border-stone-200 px-5 py-4 sticky top-0 bg-white z-10">
          <div>
            <h1 id={titleId} className="text-lg font-semibold text-stone-900">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-0.5 text-sm text-stone-600">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={`Close ${title}`}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </dialog>
  );
}
