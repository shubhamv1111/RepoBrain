"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Message, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useRepo } from "@/lib/queries";
import type { RepoStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import ReindexButton from "./ReindexButton";

const STEPS: [RepoStatus, string][] = [
  ["cloning", "Downloading the code"],
  ["analysing", "Reading files and imports"],
  ["saving", "Preparing search"],
];

const homeLink = <Link href="/" className="inline-flex h-9 items-center rounded-md border border-line-strong bg-raised px-3.5 text-sm font-medium hover:border-dim">Your repositories</Link>;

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
    <div className="mx-auto max-w-sm px-6 py-20">
      <h2 className="text-lg font-semibold">{status === "queued" ? "Waiting to start" : "Reading the repository"}</h2>
      <p className="mt-1.5 text-sm text-soft">This usually takes a few seconds. Large repositories need up to a minute.</p>
      <ol className="mt-7 space-y-4" aria-live="polite">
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
  );
}

/** Shows the page once the repository is ready, and what is happening until then. */
export default function RepoGate({ repoId, children }: { repoId: string; children: React.ReactNode }) {
  const { data: repo, error } = useRepo(repoId);

  if (error && !repo) return <Message title="This repository could not be opened" action={homeLink}>{error.message}</Message>;
  if (!repo) return <div className="space-y-4 p-6"><Skeleton className="h-28" /><Skeleton className="h-64" /></div>;
  if (repo.status === "failed") {
    return (
      <Message title="This repository could not be read" action={<><ReindexButton repo={repo} variant="primary">Try again</ReindexButton>{homeLink}</>}>
        {repo.error ?? "Something went wrong while reading this repository."}
      </Message>
    );
  }
  if (repo.needsReindex) {
    return (
      <Message title="Read this repository again?" action={<ReindexButton repo={repo} variant="primary">Read it again</ReindexButton>}>
        It was added with an older version of RepoBrain. Reading it again fetches the latest code and usually takes a few seconds.
      </Message>
    );
  }
  if (repo.status !== "ready") return <Indexing repoId={repoId} initial={repo.status} />;
  return children;
}
