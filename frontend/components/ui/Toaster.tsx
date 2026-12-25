"use client";

import { CircleCheck } from "lucide-react";
import { useToasts } from "@/lib/toast";

export default function Toaster() {
  const toasts = useToasts();
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:left-auto sm:items-end">
      {toasts.map((t) => <p key={t.id} className="flex animate-rise items-center gap-2.5 rounded-xl border border-line-strong bg-raised px-4 py-3 text-sm shadow-2xl"><CircleCheck className="size-4 text-ok" /> {t.text}</p>)}
    </div>
  );
}
