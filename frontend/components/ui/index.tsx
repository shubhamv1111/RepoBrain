"use client";

import { Loader2, X } from "lucide-react";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const BUTTON = {
  primary: "bg-brand text-[#1b0d03] hover:bg-brand-hover font-semibold",
  secondary: "border border-line-strong bg-raised text-fg hover:border-dim",
  ghost: "text-soft hover:bg-raised hover:text-fg",
  danger: "text-bad hover:bg-bad/10",
};

type ButtonProps = ComponentProps<"button"> & { variant?: keyof typeof BUTTON; busy?: boolean };

export function Button({ variant = "secondary", busy, className, children, disabled, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md px-3.5 text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        BUTTON[variant],
        className,
      )}
      {...props}
    >
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function IconButton({ label, className, ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-dim transition-colors hover:bg-raised hover:text-fg",
        className,
      )}
      {...props}
    />
  );
}

export const inputClass =
  "h-10 w-full rounded-md border border-line-strong bg-page px-3 text-sm text-fg placeholder:text-dim focus:border-brand focus:outline-none disabled:opacity-60";

export function Panel({ title, aside, children, className }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border border-line bg-panel", className)}>
      {title && (
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line px-5 py-2.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Notice({ tone = "bad", children }: { tone?: "bad" | "ok" | "warn"; children: ReactNode }) {
  const tones = { bad: "border-bad/30 bg-bad/8", ok: "border-ok/30 bg-ok/8", warn: "border-warn/30 bg-warn/8" };
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cn("animate-appear rounded-md border px-3.5 py-2.5 text-sm text-fg", tones[tone])}>
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-raised", className)} />;
}

/** A centred message for empty, loading and error pages. */
export function Message({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-20 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="mt-2 text-sm leading-6 text-soft">{children}</div>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className={cn("w-[calc(100vw-2rem)] rounded-lg border border-line-strong bg-panel text-fg shadow-2xl", wide ? "max-w-6xl" : "max-w-md")}
    >
      {open && (
        <div className="animate-appear">
          <div className="flex items-center justify-between border-b border-line py-3 pr-3 pl-5">
            <h2 className="font-semibold">{title}</h2>
            <IconButton label="Close" onClick={onClose}><X className="size-4" /></IconButton>
          </div>
          <div className="p-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}
