"use client";

import { Activity, CloudOff, Network, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Commits from "@/components/insights/Commits";
import Connections from "@/components/insights/Connections";
import FileBars from "@/components/insights/FileBars";
import Issues from "@/components/insights/Issues";
import { Button, Message } from "@/components/ui";
import { InsightsContentSkeleton, InsightsSkeleton } from "@/components/ui/skeletons";
import { useInsights, useRepo } from "@/lib/queries";
import { cn } from "@/lib/utils";

const VIEWS = {
  connections: ["Connections", "Which files depend on each other. Files used by many others deserve the most care when you change them.", Network],
  issues: ["Possible issues", "Found by automatic checks. They point to places worth a look and are not a security audit.", ShieldAlert],
  activity: ["Activity", "What has been worked on lately. Code that changes often is where bugs tend to appear.", Activity],
} as const;
type View = keyof typeof VIEWS;

function Insights() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const params = useSearchParams();
  const { data: repo } = useRepo(id);
  const { data, error, refetch } = useInsights(id);
  const asked = params.get("view");
  const view: View = asked && asked in VIEWS ? (asked as View) : "connections";
  const href = (v: View, file?: string) => `/repo/${id}/insights?view=${v}${file ? `&file=${encodeURIComponent(file)}` : ""}`;

  if (error) return <Message icon={CloudOff} title="Insights could not be loaded" action={<Button onClick={() => refetch()}>Try again</Button>}>{error.message}</Message>;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-6">
      <nav aria-label="Insights" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-panel p-1">
        {(Object.keys(VIEWS) as View[]).map((v) => { const Icon = VIEWS[v][2]; return (
          <Link key={v} href={href(v)} aria-current={v === view ? "page" : undefined} className={cn("flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm whitespace-nowrap transition-colors", v === view ? "bg-raised font-medium text-fg" : "text-soft hover:text-fg")}>
            <Icon className={cn("hidden size-4 sm:block", v === view ? "text-brand" : "text-dim")} />{VIEWS[v][0]}{v === "issues" && !!data?.issues.items.length && <span className="text-xs text-dim tabular-nums">{data.issues.items.length}</span>}
          </Link>
        ); })}
      </nav>
      <p className="mt-4 mb-6 max-w-2xl text-sm leading-6 text-soft">{VIEWS[view][1]}</p>

      {!data ? <InsightsContentSkeleton view={view} />
        : view === "connections" ? <Connections repoId={id} graph={data.dependencyGraph} selected={params.get("file")} onSelect={(file) => router.push(href("connections", file), { scroll: false })} />
        : view === "issues" ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <Issues repoId={id} issues={data.issues} />
            <FileBars repoId={id} title="Largest files" note="Without tests" unit="line" files={data.hotspots.largestFiles} empty="No source files were found." />
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <Commits repoId={id} repoUrl={repo?.repoUrl ?? ""} commits={data.commits} />
            <FileBars repoId={id} title="Changed most often" note={`Last ${data.hotspots.commitsAnalysed} commits`} unit="commit" files={data.hotspots.mostChanged} empty="There is not enough history to compare." />
          </div>
        )}
    </div>
  );
}

export default function InsightsPage() {
  return <Suspense fallback={<InsightsSkeleton />}><Insights /></Suspense>;
}
