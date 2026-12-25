"use client";

import { CircleAlert, CircleCheck, Compass, Loader2, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const BUTTON = {
  primary: "bg-brand text-[#1b0d03] hover:bg-brand-hover font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]",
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
        "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,scale] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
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
        "inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-dim transition-colors hover:bg-raised hover:text-fg",
        className,
      )}
      {...props}
    />
  );
}

export const inputClass =
  "h-10 w-full rounded-lg border border-line-strong bg-page px-3 text-sm text-fg transition-[border-color,box-shadow] placeholder:text-dim hover:border-dim focus:border-brand focus:shadow-[0_0_0_3px_rgb(244_123_42/0.18)] focus:outline-none disabled:opacity-60";

export function Panel({ title, icon: Icon, aside, children, className }: { title?: ReactNode; icon?: LucideIcon; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("card", className)}>
      {title && (
        <div className="flex min-h-13 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line px-5 py-2.5">
          <h2 className="flex items-center gap-2.5 text-sm font-semibold">{Icon && <Icon className="size-4 text-dim" />}{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Notice({ tone = "bad", children }: { tone?: "bad" | "ok" | "warn"; children: ReactNode }) {
  const Icon = tone === "ok" ? CircleCheck : tone === "warn" ? TriangleAlert : CircleAlert;
  const tones = { bad: "border-bad/30 bg-bad/8", ok: "border-ok/30 bg-ok/8", warn: "border-warn/30 bg-warn/8" };
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cn("flex animate-appear items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-5 text-fg", tones[tone])}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", { bad: "text-bad", ok: "text-ok", warn: "text-warn" }[tone])} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden style={style} className={cn("animate-shimmer rounded-md bg-raised bg-[linear-gradient(100deg,transparent_35%,rgb(255_255_255/0.07)_50%,transparent_65%)] bg-[length:200%_100%]", className)} />;
}

/** A centred message for empty, loading and error pages. */
export function Message({ title, icon: Icon = Compass, children, action }: { title: string; icon?: LucideIcon; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md animate-rise flex-col items-center px-6 py-20 text-center">
      <span className="card mb-5 flex size-12 items-center justify-center"><Icon className="size-5 text-soft" /></span>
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
      className={cn("w-[calc(100vw-2rem)] rounded-2xl border border-line-strong bg-panel text-fg shadow-2xl", wide ? "max-w-6xl" : "max-w-md")}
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
