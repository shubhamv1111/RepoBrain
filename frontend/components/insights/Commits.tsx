"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, inputClass, Panel } from "@/components/ui";
import type { Commit } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

export default function Commits({ repoId, repoUrl, commits }: { repoId: string; repoUrl: string; commits: Commit[] }) {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [all, setAll] = useState(false);
  const ask = (e: React.FormEvent) => {
    e.preventDefault();
    if (question.trim()) router.push(`/repo/${repoId}/chat?q=${encodeURIComponent(`From the recent commits: ${question.trim()}`)}`);
  };
  return (
    <Panel title="Recent commits">
      <form onSubmit={ask} className="flex gap-2 border-b border-line p-4">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about recent changes, like “what was fixed lately?”" aria-label="Question about recent commits" className={cn(inputClass, "h-9")} />
        <Button type="submit" disabled={!question.trim()}>Ask</Button>
      </form>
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
