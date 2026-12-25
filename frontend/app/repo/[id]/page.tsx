"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AskBox from "@/components/repo/AskBox";
import Diagram from "@/components/repo/Diagram";
import { Button, Panel, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useRepo } from "@/lib/queries";
import type { RepoOverview } from "@/lib/types";
import { askHref, codeHref, LANGUAGE_COLORS, languageName, plural, timeAgo } from "@/lib/utils";

const STARTERS = ["How do I install and run it?", "Where does execution start, and what happens next?", "What changed in the latest commits?"];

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

function Facts({ repo }: { repo: RepoOverview }) {
  const languages = repo.languages.filter((l) => l.percent >= 1).slice(0, 4);
  return (
    <ul className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-soft">
      {languages.map((l) => (
        <li key={l.name} className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-full" style={{ background: LANGUAGE_COLORS[l.name] ?? "#6d727c" }} />{languageName(l.name)} <span className="text-dim tabular-nums">{Math.round(l.percent)}%</span></li>
      ))}
      <li className="tabular-nums">{plural(repo.metrics!.files, "file")}</li>
      <li className="tabular-nums">{plural(repo.metrics!.lines, "line")}</li>
      {repo.indexedAt && <li className="text-dim">Code from {timeAgo(repo.indexedAt)}</li>}
    </ul>
  );
}

function ReadingPath({ repo }: { repo: RepoOverview }) {
  return (
    <Panel title="Read these first">
      {!repo.readingPath.length && <p className="p-5 text-sm text-soft">There is no source code to read here. <Link href={`/repo/${repo.id}/code`} className="text-brand hover:underline">Browse all files</Link></p>}
      <ol className="divide-y divide-line">
        {repo.readingPath.map(({ path, why }, i) => (
          <li key={path}>
            <Link href={codeHref(repo.id, { path })} className="group flex items-baseline gap-4 px-5 py-3 hover:bg-raised/50">
              <span className="w-3 shrink-0 text-sm text-brand tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-mono text-[13px] group-hover:text-brand">{path}</span><span className="mt-0.5 block text-sm leading-6 text-soft">{why}</span></span>
            </Link>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export default function OverviewPage() {
  const { id } = useParams<{ id: string }>();
  const { data: repo } = useRepo(id);
  if (!repo?.metrics) return null;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 md:px-6 md:py-10">
      <div><Summary repo={repo} /><Facts repo={repo} /></div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ReadingPath repo={repo} />
        <Panel title="Ask a question">
          <div className="p-4 pb-3"><AskBox repoId={id} placeholder="How does it work?" /></div>
          <ul className="pb-2">
            {STARTERS.map((q) => (
              <li key={q}><Link href={askHref(id, q)} className="group flex items-start gap-3 px-5 py-2 text-sm leading-6 text-soft hover:text-fg"><span className="flex-1">{q}</span><ArrowRight className="mt-1 size-4 shrink-0 text-dim group-hover:text-brand" /></Link></li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="How the parts fit together" aside={repo.mermaidDiagram && <span className="text-xs text-dim">{repo.diagramSource === "ai" ? "Drawn by AI from the code structure" : "Folders that import each other"}</span>}>
        <div className="p-5">
          {repo.mermaidDiagram ? <Diagram code={repo.mermaidDiagram} /> : <p className="text-sm text-dim">{repo.aiStatus === "pending" ? "Drawing the diagram." : "There is not enough structure to draw a diagram."}</p>}
        </div>
      </Panel>
    </div>
  );
}
