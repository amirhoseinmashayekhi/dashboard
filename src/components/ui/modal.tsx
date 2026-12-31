"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { IconButton } from "./button";

const SHAPES = {
  // In a right-to-left page the inline start is the right edge.
  drawer: "ms-0 me-auto h-dvh max-h-none w-72 max-w-[85vw]",
  panel: "ms-0 me-auto h-dvh max-h-none w-[26rem] max-w-full",
  center: "m-auto w-[28rem] max-w-[calc(100vw-2rem)] rounded-card",
};

/**
 * The browser's own modal dialog. It keeps Tab inside, closes with Escape and returns
 * focus to the button that opened it.
 */
export function Modal({ open, onClose, title, shape = "center", children }: {
  open: boolean; onClose: () => void; title: string; shape?: keyof typeof SHAPES; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} aria-label={title} onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className={`bg-surface p-0 ${SHAPES[shape]}`}>
      {open && (
        <div className="flex min-h-full flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line px-4">
            <h2 className="font-semibold">{title}</h2>
            <IconButton label="بستن" onClick={() => ref.current?.close()}><X size={20} aria-hidden /></IconButton>
          </div>
          <div className="grow p-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}
