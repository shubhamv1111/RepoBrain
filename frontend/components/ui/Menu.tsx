"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A button with a small panel below it. Closes on Escape, an outside click, or after a choice. */
export default function Menu({ label, trigger, children, className, panelClassName }: { label: string; trigger: ReactNode; children: ReactNode; className?: string; panelClassName?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      root.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={root} className="relative min-w-0">
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className={cn("flex h-9 max-w-full items-center gap-2 rounded-lg px-2 text-sm hover:bg-raised", open && "bg-raised", className)}>
        {trigger}
      </button>
      {open && (
        <div onClick={(e) => { if ((e.target as Element).closest("a, [data-close]")) setOpen(false); }} className={cn("absolute top-full z-50 mt-1.5 animate-appear rounded-xl border border-line-strong bg-panel p-1.5 shadow-2xl", panelClassName)}>
          {children}
        </div>
      )}
    </div>
  );
}

export const menuItem = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-soft hover:bg-raised hover:text-fg";
