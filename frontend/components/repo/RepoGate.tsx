"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Check, CloudOff, Loader2, RefreshCw, SearchX } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Message } from "@/components/ui";
import { ChatSkeleton, CodeSkeleton, InsightsSkeleton, OverviewSkeleton } from "@/components/ui/skeletons";
import { api } from "@/lib/api";
import { useRepo } from "@/lib/queries";
import { toast } from "@/lib/toast";
import type { RepoStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import ReindexButton from "./ReindexButton";

const STEPS: [RepoStatus, string][] = [
  ["cloning", "Downloading the code"],
  ["analysing", "Reading files and imports"],
  ["saving", "Preparing search"],
];

const homeLink = <Link href="/" className="inline-flex h-9 items-center rounded-lg border border-line-strong bg-raised px-3.5 text-sm font-medium hover:border-dim">Your repositories</Link>;

function Indexing({ repoId, initial }: { repoId: string; initial: RepoStatus }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState(initial);

  useEffect(() => {
    const abort = new AbortController();
    (async () => {
      while (!abort.signal.aborted) {
        try {
          for await (const event of api.progress(repoId, abort.signal)) {
            if (event.status === "ready" || event.status === "failed") {
              queryClient.invalidateQueries({ queryKey: ["repos"] });
              await queryClient.invalidateQueries({ queryKey: ["repo", repoId] });
              if (event.status === "ready") toast("Ready to explore");
              return;
            }
            setStatus(event.status);
          }
        } catch {
          // The connection dropped. The stream always starts with the current state, so reconnect.
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    })();
    return () => abort.abort();
  }, [repoId, queryClient]);

  const current = STEPS.findIndex(([s]) => s === status);
  return (
    <div className="mx-auto max-w-md px-5 py-14 md:py-20">
      <div className="card animate-rise p-6 md:p-7">
      <h2 className="text-lg font-semibold">{status === "queued" ? "Waiting to start" : "Reading the repository"}</h2>
      <p className="mt-1.5 text-sm text-soft">Usually done in seconds. Large repositories or a slow connection can take a minute or more.</p>
      <div role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={3} aria-valuenow={Math.max(current, 0)} className="mt-6 h-1.5 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-brand transition-[width] duration-700 ease-out" style={{ width: `${[6, 30, 60, 88][current + 1]}%` }} /></div>
      <ol className="mt-6 space-y-4" aria-live="polite">
        {STEPS.map(([step, label], i) => (
          <li key={step} className={cn("flex items-center gap-3 text-sm", i > current ? "text-dim" : "text-fg")}>
            <span className={cn("flex size-6 items-center justify-center rounded-full border", i < current ? "border-ok/40 text-ok" : i === current ? "border-brand/50 text-brand" : "border-line-strong")}>
              {i < current ? <Check className="size-3.5" /> : i === current ? <Loader2 className="size-3.5 animate-spin" /> : null}
            </span>
            {label}
          </li>
        ))}
      </ol>
      </div>
    </div>
  );
}

/** Shows the page once the repository is ready, and what is happening until then. */
export default function RepoGate({ repoId, children }: { repoId: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: repo, error } = useRepo(repoId);

  if (error && !repo) return <Message icon={SearchX} title="This repository could not be opened" action={homeLink}>{error.message}</Message>;
  if (!repo) {
    const page = pathname.split("/")[3];
    return page === "code" ? <CodeSkeleton /> : page === "chat" ? <ChatSkeleton /> : page === "insights" ? <InsightsSkeleton /> : <OverviewSkeleton />;
  }
  if (repo.status === "failed") {
    return (
      <Message icon={CloudOff} title="This repository could not be read" action={<><ReindexButton repo={repo} variant="primary">Try again</ReindexButton>{homeLink}</>}>
        {repo.error ?? "Something went wrong while reading this repository."}
      </Message>
    );
  }
  if (repo.needsReindex) {
    return (
      <Message icon={RefreshCw} title="Read this repository again?" action={<ReindexButton repo={repo} variant="primary">Read it again</ReindexButton>}>
        It was added with an older version of RepoBrain. Reading it again fetches the latest code and usually takes a few seconds.
      </Message>
    );
  }
  if (repo.status !== "ready") return <Indexing repoId={repoId} initial={repo.status} />;
  return children;
}
