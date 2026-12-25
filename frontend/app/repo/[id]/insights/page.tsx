"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import Commits from "@/components/insights/Commits";
import FileBars from "@/components/insights/FileBars";
import Issues from "@/components/insights/Issues";
import { Button, Message, Panel, Skeleton } from "@/components/ui";
import { useInsights, useRepo } from "@/lib/queries";

const DependencyGraph = dynamic(() => import("@/components/insights/DependencyGraph"), { ssr: false, loading: () => <Skeleton className="m-5 h-[480px]" /> });

export default function InsightsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: repo } = useRepo(id);
  const { data, error, refetch } = useInsights(id);

  if (error) return <Message title="Insights could not be loaded" action={<Button onClick={() => refetch()}>Try again</Button>}>{error.message}</Message>;
  if (!data) return <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6"><Skeleton className="h-[520px]" /><Skeleton className="h-48" /></div>;

  const { dependencyGraph: graph, hotspots } = data;
  const mapped = graph.nodes.filter((n) => n.position).length;
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
      <Panel
        title="How files depend on each other"
        aside={mapped > 0 && <span className="text-xs text-dim">{graph.totalConnected > mapped && `The ${mapped} most connected of ${graph.totalConnected} files. `}Select a file to see what it uses and what uses it.</span>}
        className="overflow-hidden"
      >
        {graph.nodes.length ? <DependencyGraph repoId={id} graph={graph} /> : <p className="p-5 text-sm text-soft">No imports between files were found. The graph supports Python, JavaScript and TypeScript.</p>}
      </Panel>
      <Issues repoId={id} issues={data.issues} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <FileBars repoId={id} title="Changed most often" note={`Last ${hotspots.commitsAnalysed} commits`} unit="commit" files={hotspots.mostChanged} empty="There is not enough history to compare." />
        <FileBars repoId={id} title="Largest files" note="Source code only" unit="line" files={hotspots.largestFiles} empty="No source files were found." />
      </div>
      <Commits repoId={id} repoUrl={repo?.repoUrl ?? ""} commits={data.commits} />
    </div>
  );
}
