"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BookOpenText, Loader2, Lock, MessageSquare, Network } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AskBox from "@/components/repo/AskBox";
import Diagram from "@/components/repo/Diagram";
import { Button, Panel, Skeleton } from "@/components/ui";
import OwnerAvatar from "@/components/ui/OwnerAvatar";
import { api } from "@/lib/api";
import { useRepo } from "@/lib/queries";
import type { RepoOverview } from "@/lib/types";
import { askHref, codeHref, LANGUAGE_COLORS, languageName, timeAgo } from "@/lib/utils";

const STARTERS = ["How do I install and run it?", "Where does execution start, and what happens next?", "What changed in the latest commits?"];

/** The summary is plain text, except that file names come in `backticks`. */
const withCode = (text: string) =>
  text.split("`").map((part, i) => (i % 2 ? <code key={i} className="rounded-md border border-line bg-raised px-1.5 py-0.5 font-mono text-[0.86em]">{part}</code> : part));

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
        <p className="flex items-center gap-2 pt-1 text-sm text-dim"><Loader2 className="size-3.5 animate-spin text-brand" /> Writing the summary. Everything else is ready to use.</p>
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
  const languages = repo.languages.filter((l) => l.percent >= 1).slice(0, 5);
  const color = (name: string) => LANGUAGE_COLORS[name] ?? "#6d727c";
  const numbers = [[repo.metrics!.files, "Files"], [repo.metrics!.lines, "Lines"], [repo.metrics!.symbols, "Functions, classes"], ...(repo.stars ? [[repo.stars, "GitHub stars"] as const] : [])] as [number, string][];
  return (
    <section aria-label="Facts" className="card grid gap-x-10 gap-y-5 p-5 md:grid-cols-[auto_minmax(0,1fr)] md:items-center">
      <dl className="flex flex-wrap gap-x-8 gap-y-4">
        {numbers.map(([n, label]) => <div key={label} className="flex flex-col-reverse"><dt className="text-xs text-dim">{label}</dt><dd className="text-lg font-semibold tabular-nums">{n.toLocaleString("en")}</dd></div>)}
      </dl>
      {languages.length > 0 && (
        <div>
          <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">{languages.map((l) => <span key={l.name} className="min-w-1" style={{ flexGrow: l.percent, background: color(l.name) }} />)}</div>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-soft">{languages.map((l) => <li key={l.name} className="flex items-center gap-2"><span aria-hidden className="size-2 rounded-full" style={{ background: color(l.name) }} />{languageName(l.name)} <span className="text-dim tabular-nums">{Math.round(l.percent)}%</span></li>)}</ul>
        </div>
      )}
    </section>
  );
}

function ReadingPath({ repo }: { repo: RepoOverview }) {
  const last = repo.readingPath.length - 1;
  return (
    <Panel title="Read these first" icon={BookOpenText}>
      {last < 0 && <p className="p-5 text-sm text-soft">There is no source code to read here. <Link href={`/repo/${repo.id}/code`} className="text-brand hover:underline">Browse all files</Link></p>}
      <ol className="p-2">
        {repo.readingPath.map(({ path, why }, i) => (
          <li key={path} className="relative">
            {i < last && <span aria-hidden className="absolute top-10 bottom-[-12px] left-[25px] w-px bg-line-strong" />}
            <Link href={codeHref(repo.id, { path })} className="group flex items-start gap-4 rounded-lg px-3 py-3 transition-colors hover:bg-raised/70">
              <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full border border-line-strong bg-panel text-xs font-semibold tabular-nums transition-colors group-hover:border-brand group-hover:text-brand">{i + 1}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-mono text-[13px] leading-6">{path}</span><span className="block text-sm leading-6 text-soft">{why}</span></span>
              <ArrowRight className="mt-1.5 size-4 shrink-0 -translate-x-1 text-brand opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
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
    <div className="mx-auto max-w-5xl animate-rise space-y-7 px-4 py-8 md:px-6 md:py-10">
      <header>
        <div className="mb-6 flex items-center gap-4">
          <OwnerAvatar owner={repo.owner} className="size-12 rounded-xl" />
          <div className="min-w-0">
            <p className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight"><span className="truncate">{repo.name}</span>{!repo.isPublic && <span className="flex items-center gap-1.5 rounded-full border border-line-strong px-2.5 py-0.5 text-xs font-medium tracking-normal text-soft"><Lock className="size-3" /> Private</span>}</p>
            <p className="text-sm text-dim">{repo.owner}{repo.indexedAt && `, code from ${timeAgo(repo.indexedAt)}`}</p>
          </div>
        </div>
        <Summary repo={repo} />
      </header>
      <Facts repo={repo} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ReadingPath repo={repo} />
        <Panel title="Ask a question" icon={MessageSquare}>
          <div className="p-4 pb-3"><AskBox repoId={id} placeholder="How does it work?" /></div>
          <ul className="px-2 pb-2">
            {STARTERS.map((q) => (
              <li key={q}><Link href={askHref(id, q)} className="group flex items-start gap-3 rounded-lg px-3 py-2 text-sm leading-6 text-soft transition-colors hover:bg-raised/70 hover:text-fg"><span className="flex-1">{q}</span><ArrowRight className="mt-1 size-4 shrink-0 text-dim group-hover:text-brand" /></Link></li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="How the parts fit together" icon={Network} aside={repo.mermaidDiagram && <span className="text-xs text-dim">{repo.diagramSource === "ai" ? "Drawn by AI from the code structure" : "Folders that import each other"}</span>}>
        <div className="p-5">
          {repo.mermaidDiagram ? <Diagram code={repo.mermaidDiagram} /> : <p className="text-sm text-dim">{repo.aiStatus === "pending" ? "Drawing the diagram." : "There is not enough structure to draw a diagram."}</p>}
        </div>
      </Panel>
    </div>
  );
}
