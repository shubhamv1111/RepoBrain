"use client";

import { ChevronRight, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Panel } from "@/components/ui";
import type { Insights, Issue, Severity } from "@/lib/types";
import { cn, codeHref } from "@/lib/utils";

const LEVELS: Record<Severity, { label: string; dot: string }> = {
  HIGH: { label: "High", dot: "bg-bad" },
  MEDIUM: { label: "Medium", dot: "bg-warn" },
  LOW: { label: "Low", dot: "bg-dim" },
};

export default function Issues({ repoId, issues: { counts, items } }: { repoId: string; issues: Insights["issues"] }) {
  const [level, setLevel] = useState<Severity | null>(null);
  const groups = new Map<string, Issue[]>();
  for (const issue of items) {
    if (!level || issue.severity === level) groups.set(issue.rule, [...(groups.get(issue.rule) ?? []), issue]);
  }

  const filters = (
    <div className="flex gap-1" role="group" aria-label="Filter by severity">
      {(Object.keys(LEVELS) as Severity[]).filter((l) => counts[l]).map((l) => (
        <button key={l} aria-pressed={level === l} onClick={() => setLevel(level === l ? null : l)} className={cn("flex items-center gap-2 rounded-md px-2.5 py-1 text-xs hover:bg-raised", level === l ? "bg-raised text-fg" : "text-soft")}>
          <span className={cn("size-2 rounded-full", LEVELS[l].dot)} aria-hidden /> {LEVELS[l].label} <span className="tabular-nums">{counts[l]}</span>
        </button>
      ))}
    </div>
  );
  return (
    <Panel title="What the checks found" aside={items.length > 0 && filters}>
      {!items.length && <div className="flex flex-col items-center px-5 py-12 text-center"><span className="flex size-11 items-center justify-center rounded-full bg-ok/12"><CircleCheck className="size-5 text-ok" /></span><p className="mt-4 font-medium">Nothing to flag</p><p className="mt-1 text-sm text-soft">The automatic checks found no known problem patterns.</p></div>}
      <div className="divide-y divide-line">
        {[...groups].map(([rule, found]) => (
          <details key={rule} className="group">
            <summary className="flex list-none items-center gap-3 px-5 py-3.5 text-sm hover:bg-raised/50">
              <span className={cn("size-2 shrink-0 rounded-full", LEVELS[found[0].severity].dot)} aria-label={`${LEVELS[found[0].severity].label} severity`} role="img" />
              <span className="flex-1 font-medium">{found[0].title}</span>
              <span className="text-xs text-dim">{found.length} {found.length === 1 ? "place" : "places"}</span>
              <ChevronRight className="size-4 text-dim transition-transform group-open:rotate-90" />
            </summary>
            <div className="px-5 pb-4 pl-10">
              <p className="mb-3 max-w-2xl text-sm leading-6 text-soft">{found[0].advice}</p>
              <ul className="space-y-1">
                {found.map((issue, i) => (
                  <li key={i}>
                    <Link href={codeHref(repoId, { path: issue.filePath, start: issue.line })} className="-mx-2 block rounded px-2 py-1.5 hover:bg-raised">
                      <span className="block truncate font-mono text-xs">{issue.filePath}<span className="text-dim">:{issue.line}</span></span>
                      <span className="block truncate font-mono text-xs leading-5 text-dim">{issue.detail}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        ))}
      </div>
    </Panel>
  );
}
