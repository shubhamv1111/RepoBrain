"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** The GitHub picture of a repository's owner, or its first letter when there is none. */
export default function OwnerAvatar({ owner, className }: { owner: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const shape = cn("size-10 shrink-0 rounded-lg border border-line bg-raised", className);
  if (failed) return <span aria-hidden className={cn(shape, "flex items-center justify-center font-semibold text-soft uppercase")}>{owner[0]}</span>;
  // eslint-disable-next-line @next/next/no-img-element -- already small, and served by GitHub's CDN
  return <img src={`https://github.com/${encodeURIComponent(owner)}.png?size=96`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={cn(shape, "object-cover")} />;
}
