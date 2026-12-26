"use client";

import { ArrowRight, Github, Loader2, Lock, RefreshCw, Search } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { useAddRepository } from "@/components/home/AddRepository";
import { GitHubConnect } from "@/components/shell/Account";
import { Button, Dialog, IconButton, inputClass, Notice, Skeleton } from "@/components/ui";
import OwnerAvatar from "@/components/ui/OwnerAvatar";
import { useGitHubRepos, useMe } from "@/lib/queries";
import type { GitHubRepo, RepoCard } from "@/lib/types";
import { cn, LANGUAGE_COLORS, timeAgo } from "@/lib/utils";

const PAGE = 10;
const COLOR_NAMES: Record<string, string> = { "c++": "cpp", "c#": "csharp", shell: "bash" };
const FILTERS = [["all", "All"], ["public", "Public"], ["private", "Private"]] as const;
const colorOf = (language: string) => LANGUAGE_COLORS[COLOR_NAMES[language.toLowerCase()] ?? language.toLowerCase()];
const keyOf = (owner: string, name: string, isPrivate: boolean) => `${owner}/${name}/${isPrivate}`.toLowerCase();

function Connect({ again }: { again: boolean }) {
  return (
    <div className="card grid items-center gap-6 p-6 md:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-raised"><Github className="size-5" /></span>
        <div>
          <p className="font-semibold">{again ? "Connect GitHub again" : "Pick from your own repositories"}</p>
          <p className="mt-1 text-sm leading-6 text-soft">{again ? "GitHub no longer accepts the earlier connection. Your account here has not changed." : "Connect GitHub to see your repositories here. Your account and everything in it stays the same."}</p>
        </div>
      </div>
      <GitHubConnect label="Connect GitHub" />
    </div>
  );
}

function Row({ repo, opened, busy, disabled, onOpen }: { repo: GitHubRepo; opened?: RepoCard; busy: boolean; disabled: boolean; onOpen: () => void }) {
  const content = (
    <>
      <OwnerAvatar owner={repo.owner} className="size-9" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm"><span className="truncate"><span className="text-dim">{repo.owner}/</span><span className="font-medium">{repo.name}</span></span>{repo.private && <Lock className="size-3.5 shrink-0 text-dim" aria-label="Private" />}</span>
        <span className="mt-0.5 block truncate text-xs leading-5 text-dim">{repo.empty ? "Nothing has been pushed yet." : repo.description || "No description"}</span>
      </span>
      {repo.language && <span className="hidden w-28 shrink-0 items-center gap-1.5 text-xs text-soft sm:flex"><span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: colorOf(repo.language) ?? "#6d727c" }} /><span className="truncate">{repo.language}</span></span>}
      {repo.pushedAt && <span className="hidden w-24 shrink-0 text-right text-xs text-dim md:block">{timeAgo(repo.pushedAt)}</span>}
      <span className="flex w-5 shrink-0 justify-end">{busy ? <Loader2 className="size-4 animate-spin text-brand" /> : !repo.empty && <ArrowRight className="size-4 text-dim transition group-hover:translate-x-0.5 group-hover:text-brand" />}</span>
    </>
  );
  const row = "group flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-raised/60 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent md:px-5";
  return opened
    ? <Link href={`/repo/${opened.id}`} className={row}>{content}</Link>
    : <button type="button" className={row} disabled={disabled || repo.empty} onClick={onOpen}>{content}</button>;
}

function Loading() {
  return (
    <div className="card divide-y divide-line" role="status" aria-label="Loading your GitHub repositories">
      {[46, 60, 38, 54, 42].map((w) => <div key={w} className="flex items-center gap-3.5 px-5 py-3.5"><Skeleton className="size-9 rounded-lg" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5" style={{ width: `${w * 0.6}%` }} /><Skeleton className="h-3" style={{ width: `${w}%` }} /></div></div>)}
    </div>
  );
}

/** The signed-in user's repositories on GitHub. Choosing one adds it, or opens it if it is already here. */
export default function GitHubRepos({ library }: { library: RepoCard[] }) {
  const me = useMe().data;
  const github = useGitHubRepos();
  const add = useAddRepository();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [shown, setShown] = useState(PAGE);
  const [connecting, setConnecting] = useState(false);
  const search = useDeferredValue(query.trim().toLowerCase());

  if (!me?.user) return null;
  const { data } = github;
  const connected = me.user.github && (!data || data.connected);
  const opened = new Map(library.map((r) => [keyOf(r.owner, r.name, !r.isPublic), r]));
  const matches = (data?.repos ?? []).filter((r) => (filter === "all" || r.private === (filter === "private")) && `${r.owner}/${r.name} ${r.description}`.toLowerCase().includes(search));
  const adding = add.isPending || add.isSuccess;

  return (
    <section aria-labelledby="github-repos">
      <div className="mb-4 flex items-center gap-2">
        <h2 id="github-repos" className="text-lg font-semibold">My GitHub repositories</h2>
        {data?.connected && <span className="rounded-full bg-raised px-2 py-0.5 text-xs text-soft tabular-nums">{data.repos.length}{data.more && "+"}</span>}
        {connected && <IconButton label="Refresh the list" className="ml-auto" disabled={github.isFetching} onClick={() => github.refetch()}><RefreshCw className={cn("size-4", github.isFetching && "animate-spin")} /></IconButton>}
      </div>

      {!connected ? <Connect again={me.user.github} /> : github.isError && !data ? (
        <div className="card flex flex-wrap items-center justify-between gap-3 p-5 text-sm text-soft">{github.error.message}<Button onClick={() => github.refetch()}>Try again</Button></div>
      ) : !data ? <Loading /> : (
        <>
          {add.isError && <div className="mb-4"><Notice>{add.error.message}</Notice></div>}
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 border-b border-line p-3 md:px-4">
              <div className="relative min-w-48 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dim" aria-hidden />
                <input type="search" aria-label="Find one of your repositories" placeholder="Find a repository" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} className={cn(inputClass, "pl-9")} />
              </div>
              {data.privateAccess ? (
                <div role="group" aria-label="Show" className="flex rounded-lg border border-line bg-page p-1">
                  {FILTERS.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setShown(PAGE); }} className={cn("h-7.5 rounded-md px-3 text-xs font-medium transition-colors", filter === value ? "bg-raised text-fg" : "text-dim hover:text-fg")}>{label}</button>)}
                </div>
              ) : <Button className="h-10" onClick={() => setConnecting(true)}><Lock className="size-3.5" /> Add private ones</Button>}
            </div>
            {matches.length ? (
              <ul className="divide-y divide-line">
                {matches.slice(0, shown).map((r) => {
                  const url = `${r.owner}/${r.name}`;
                  return <li key={url}><Row repo={r} opened={opened.get(keyOf(r.owner, r.name, r.private))} busy={adding && add.variables?.url === url} disabled={adding} onOpen={() => add.mutate({ url })} /></li>;
                })}
              </ul>
            ) : <p className="px-5 py-10 text-center text-sm text-dim">{data.repos.length ? "No repository matches." : "You have no repositories on GitHub yet."}</p>}
            {matches.length > shown && <button type="button" onClick={() => setShown(shown + 3 * PAGE)} className="h-11 w-full border-t border-line text-sm font-medium text-soft hover:bg-raised/60 hover:text-fg">Show more ({matches.length - shown})</button>}
          </div>
          <p className="mt-3 text-xs leading-5 text-dim">
            An organisation is missing? It may have to <a href={me.githubAccessUrl} target="_blank" rel="noreferrer" className="text-soft underline underline-offset-2 hover:text-fg">allow RepoBrain on GitHub</a> first. You can also end the access there.
            {data.more && " Only the 500 most recent are listed; paste a link for older ones."}
          </p>
          <Dialog open={connecting} onClose={() => setConnecting(false)} title="Add private repositories"><GitHubConnect variant="primary" /></Dialog>
        </>
      )}
    </section>
  );
}
