"use client";

import { useEffect, useRef, useState } from "react";
import { buttonClass } from "../ui/button";

export function Dropdown({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  return (
    <div ref={box} className="relative" onKeyDown={(e) => { if (e.key === "Escape" && open) { setOpen(false); button.current?.focus(); } }}>
      <button ref={button} type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={buttonClass()}>{label}</button>
      {open && <div className="absolute end-0 top-full z-10 mt-1 w-56 rounded-card border border-line bg-surface p-2 shadow-lg">{children}</div>}
    </div>
  );
}
