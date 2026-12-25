"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Diagram from "@/components/repo/Diagram";
import { Button, Panel, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useRepo } from "@/lib/queries";
import type { RepoOverview } from "@/lib/types";
import { LANGUAGE_COLORS, languageName, timeAgo } from "@/lib/utils";

const STARTERS = ["What does this project do, and how do I run it?", "Where does execution start, and what happens next?", "What changed in the latest commits?"];

/** The summary is plain text, except that file names come in `backticks`. */
const withCode = (text: string) =>
  text.split("`").map((part, i) => (i % 2 ? <code key={i} className="rounded bg-raised px-1.5 py-0.5 font-mono text-[0.86em]">{part}</code> : part));

function Summary({ repo }: { repo: RepoOverview }) {
  const queryClient = useQueryClient();
  const rewrite = useMutation({
    mutationFn: () => api.rewriteSummary(repo.id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["repo", repo.id] }),
  });

  if (repo.summary) return <p className="max-w-3xl text-[17px] leading-8 text-pretty text-fg/90">{withCode(repo.summary)}</p>;
  if (repo.aiStatus === "pending") {
    return (
      <div className="max-w-3xl space-y-3" role="status" aria-label="Writing the summary">
        <Skeleton className="h-4" /><Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-2/3" />
        <p className="text-sm text-dim">Writing the summary. Everything else is ready to use.</p>
      </div>
    );
  }
  return (
    <div className="max-w-3xl">
      {repo.description && <p className="mb-3 text-[17px] leading-8 text-fg/90">{repo.description}</p>}
      <div className="flex flex-wrap items-center gap-3 text-sm text-soft">
        <span>{rewrite.error?.message ?? repo.aiError ?? "The AI summary is missing."}</span>
        <Button busy={rewrite.isPending} onClick={() => rewrite.mutate()}>Write summary</Button>
      </div>
    </div>
  );
}

function Languages({ languages }: { languages: RepoOverview["languages"] }) {
  const shown = languages.filter((l) => l.percent >= 0.1).slice(0, 6);
  const color = (name: string) => LANGUAGE_COLORS[name] ?? "#6d727c";
  if (!shown.length) return <p className="text-sm text-dim">No programming languages found.</p>;
  return (
    <>
      <div className="mb-4 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {shown.map((l) => <div key={l.name} style={{ flexGrow: l.percent, background: color(l.name) }} className="min-w-1" />)}
      </div>
      <ul className="space-y-2 text-sm">
        {shown.map((l) => (
          <li key={l.name} className="flex items-center gap-2.5">
            <span className="size-2.5 rounded-full" style={{ background: color(l.name) }} aria-hidden />
            {languageName(l.name)}
            <span className="ml-auto text-dim tabular-nums">{l.percent}%</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function OverviewPage() {
  const { id } = useParams<{ id: string }>();
  const { data: repo } = useRepo(id);
  if (!repo?.metrics) return null;

  const facts = [["Files", repo.metrics.files], ["Lines", repo.metrics.lines], ["Functions and classes", repo.metrics.symbols], ["Recent commits read", repo.metrics.commits]] as const;
  return (
    <div className="mx-auto max-w-6xl space-y-9 px-4 py-8 md:px-6">
      <Summary repo={repo} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel title="Architecture" aside={repo.mermaidDiagram && <span className="text-xs text-dim">{repo.diagramSource === "ai" ? "Drawn by AI from the code structure" : "Folders that import each other"}</span>}>
          <div className="p-5">
            {repo.mermaidDiagram ? <Diagram code={repo.mermaidDiagram} /> : <p className="text-sm text-dim">{repo.aiStatus === "pending" ? "Drawing the diagram." : "There is not enough structure to draw a diagram."}</p>}
          </div>
        </Panel>
        <div className="space-y-6">
          <Panel title="Ask about it">
            <ul className="divide-y divide-line">
              {STARTERS.map((q) => (
                <li key={q}>
                  <Link href={`/repo/${id}/chat?q=${encodeURIComponent(q)}`} className="group flex items-start gap-3 px-5 py-3 text-sm leading-6 text-soft hover:text-fg">
                    <span className="flex-1">{q}</span><ArrowRight className="mt-1 size-4 shrink-0 text-dim group-hover:text-brand" />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Languages"><div className="p-5"><Languages languages={repo.languages} /></div></Panel>
          <Panel title="Size" aside={repo.indexedAt && <span className="text-xs text-dim">Indexed {timeAgo(repo.indexedAt)}</span>}>
            <dl className="space-y-2.5 p-5 text-sm">
              {facts.map(([label, value]) => <div key={label} className="flex justify-between gap-4"><dt className="text-soft">{label}</dt><dd className="tabular-nums">{value.toLocaleString("en")}</dd></div>)}
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
