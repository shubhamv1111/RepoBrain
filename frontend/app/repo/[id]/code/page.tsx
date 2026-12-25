"use client";

import { PanelLeft, Sparkles } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import CodeView from "@/components/CodeView";
import FileTree from "@/components/repo/FileTree";
import { IconButton } from "@/components/ui";
import { CodeSkeleton } from "@/components/ui/skeletons";
import { useInsights, useRepo } from "@/lib/queries";
import type { RepoOverview } from "@/lib/types";
import { askHref, cn, codeHref, fileName, plural } from "@/lib/utils";

function ReadFirst({ repo, path }: { repo: RepoOverview; path: string }) {
  if (!repo.readingPath.length) return null;
  return (
    <div className="border-b border-line px-1.5 pt-3 pb-2.5">
      <h2 className="mb-1.5 px-2 text-xs font-medium text-dim">Read these first</h2>
      <ol>
        {repo.readingPath.map((step, i) => (
          <li key={step.path}>
            <Link href={codeHref(repo.id, { path: step.path })} title={`${step.path}: ${step.why}`} aria-current={step.path === path ? "true" : undefined} className={cn("flex h-8 items-center gap-2.5 rounded-lg px-2 text-[13px] transition-colors", step.path === path ? "bg-raised text-fg" : "text-soft hover:bg-raised/60 hover:text-fg")}>
              <span className="w-2 text-xs text-brand tabular-nums">{i + 1}</span><span className="truncate">{fileName(step.path)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** What the open file is for and how it connects to the rest. */
function FileContext({ repo, path }: { repo: RepoOverview; path: string }) {
  const { data } = useInsights(repo.id);
  const why = repo.readingPath.find((s) => s.path === path)?.why;
  const node = data?.dependencyGraph.nodes.find((n) => n.id === path);
  return (
    <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-1.5 text-sm text-soft">
      {why && <span className="min-w-0 truncate">{why}</span>}
      {node && <Link href={`/repo/${repo.id}/insights?view=connections&file=${encodeURIComponent(path)}`} className="text-dim underline-offset-4 hover:text-fg hover:underline">Used by {plural(node.usedBy, "file")}, uses {node.uses}</Link>}
      <Link href={askHref(repo.id, `Explain what ${path} does and what uses it.`)} className="ml-auto flex h-8 items-center gap-2 rounded-lg border border-brand/40 bg-brand/10 px-3 font-medium text-brand transition-colors hover:bg-brand/20"><Sparkles className="size-3.5" /> Explain this file</Link>
    </div>
  );
}

function Browser() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { data: repo } = useRepo(id);
  const [browsing, setBrowsing] = useState<string | null>(null); // phones show the list or the file

  if (!repo) return null;
  const path = params.get("path") ?? repo.readingPath[0]?.path ?? repo.files[0].path;
  const listOpen = browsing === path; // choosing a file closes the list
  const [start, end] = (params.get("lines") ?? "").split("-").map((n) => Number(n) || undefined);
  return (
    <div className="flex h-full">
      <div className={cn("w-full shrink-0 flex-col border-r border-line md:flex md:w-68", listOpen ? "flex" : "hidden")}>
        <ReadFirst repo={repo} path={path} />
        <div className="min-h-0 flex-1"><FileTree files={repo.files} selected={path} onSelect={(next) => (next === path ? setBrowsing(null) : router.push(codeHref(id, { path: next }), { scroll: false }))} /></div>
      </div>
      <div className={cn("min-w-0 flex-1 flex-col md:flex", listOpen ? "hidden" : "flex")}>
        <div className="min-h-0 flex-1">
          <CodeView repoId={id} path={path} start={start} end={end}
            actions={<IconButton label="Show files" className="md:hidden" onClick={() => setBrowsing(path)}><PanelLeft className="size-4" /></IconButton>}
            context={<FileContext repo={repo} path={path} />} />
        </div>
      </div>
    </div>
  );
}

export default function CodePage() {
  return <Suspense fallback={<CodeSkeleton />}><Browser /></Suspense>;
}
