"use client";

import { useState } from "react";
import AskBox from "@/components/repo/AskBox";
import { Button, Panel } from "@/components/ui";
import type { Commit } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

export default function Commits({ repoId, repoUrl, commits }: { repoId: string; repoUrl: string; commits: Commit[] }) {
  const [all, setAll] = useState(false);
  return (
    <Panel title="Recent commits">
      <div className="border-b border-line p-4"><AskBox repoId={repoId} prefix="From the recent commits: " placeholder="What was fixed lately?" /></div>
      <ul className="divide-y divide-line">
        {commits.slice(0, all ? undefined : 8).map((c) => (
          <li key={c.hash} className="flex items-baseline gap-4 px-5 py-3 text-sm">
            <a href={`${repoUrl}/commit/${c.hash}`} target="_blank" rel="noreferrer" className="shrink-0 font-mono text-xs text-dim hover:text-brand">{c.hash}</a>
            <div className="min-w-0 flex-1">
              <p className="break-words">{c.message}</p>
              <p className="mt-0.5 text-xs text-dim">{c.author}, {timeAgo(c.date)}{c.files > 0 && `, ${c.files} ${c.files === 1 ? "file" : "files"}`}</p>
            </div>
          </li>
        ))}
      </ul>
      {commits.length > 8 && <div className="border-t border-line p-2 text-center"><Button variant="ghost" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${commits.length}`}</Button></div>}
    </Panel>
  );
}
