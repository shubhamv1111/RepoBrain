"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SignInButton } from "@/components/shell/Account";
import { Button, inputClass, Notice, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe, useRepos } from "@/lib/queries";
import type { RepoCard } from "@/lib/types";
import { cn, languageName, timeAgo } from "@/lib/utils";

function AddRepository() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const [url, setUrl] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [token, setToken] = useState("");

  const add = useMutation({
    mutationFn: () => api.addRepo(url.trim(), isPrivate ? token.trim() : undefined),
    onSuccess: ({ repoId }) => {
      queryClient.invalidateQueries({ queryKey: ["repos"] });
      router.push(`/repo/${repoId}`);
    },
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (url.trim()) add.mutate(); }}>
      <label htmlFor="repo-url" className="sr-only">GitHub repository link</label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <input
          id="repo-url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://github.com/owner/repo"
          autoComplete="off"
          spellCheck={false}
          className={cn(inputClass, "h-12 shrink-0 px-4 font-mono text-[15px] sm:w-auto sm:flex-1")}
        />
        <Button type="submit" variant="primary" className="h-12 px-6" busy={add.isPending || add.isSuccess} disabled={!url.trim()}>
          Analyse
        </Button>
      </div>

      <label className="mt-3.5 inline-flex items-center gap-2.5 text-sm text-soft">
        <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} className="size-4 accent-brand" />
        This is a private repository
      </label>

      {isPrivate && (
        <div className="mt-3 animate-appear rounded-lg border border-line bg-panel p-4">
          {me.data?.user ? (
            <>
              <label htmlFor="gh-token" className="text-sm font-medium">GitHub access token</label>
              <input id="gh-token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_..." className={cn(inputClass, "mt-2 font-mono")} />
              <p className="mt-2 text-xs leading-5 text-dim">
                <a className="text-soft underline underline-offset-2 hover:text-fg" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Create a token</a>{" "}
                with read access to “Contents”. It is used for this download only and never stored. Only you will see this repository.
              </p>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-soft">Sign in first, so that only you can open it.</p>
              <SignInButton />
            </div>
          )}
        </div>
      )}

      {add.isError && <div className="mt-4"><Notice>{add.error.message}</Notice></div>}
    </form>
  );
}

function RepoRow({ repo }: { repo: RepoCard }) {
  const state = repo.needsReindex ? "Needs re-indexing" : repo.status === "ready" ? null : "Indexing";
  return (
    <li>
      <Link href={`/repo/${repo.id}`} className="group flex items-baseline gap-4 px-1 py-3.5 transition-colors hover:bg-panel sm:px-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate font-medium group-hover:text-brand">
            <span className="truncate">{repo.owner}/{repo.name}</span>
            {!repo.isPublic && <Lock className="size-3.5 shrink-0 text-dim" aria-label="Private" />}
          </p>
          {repo.description && <p className="mt-0.5 truncate text-sm text-dim">{repo.description}</p>}
        </div>
        <p className="shrink-0 text-right text-xs leading-5 text-dim">
          {state ? <span className="text-warn">{state}</span> : <>{repo.language && `${languageName(repo.language)}, `}{repo.files} files</>}
          {repo.indexedAt && <span className="hidden sm:block">{timeAgo(repo.indexedAt)}</span>}
        </p>
      </Link>
    </li>
  );
}

export default function HomePage() {
  const { data: repos, isPending, error } = useRepos();
  return (
    <div className="mx-auto max-w-3xl px-5 pt-14 pb-16 md:pt-24">
      <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-[40px] md:leading-[1.15]">Understand any GitHub repository</h1>
      <p className="mt-3.5 mb-8 max-w-xl leading-7 text-soft">
        Paste a link to get a summary, a map of how the code fits together, and answers that point to the exact lines.
      </p>
      <AddRepository />

      <h2 className="mt-16 mb-2 text-sm font-semibold">Recently analysed</h2>
      {isPending && <div className="space-y-3 pt-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>}
      {error && <Notice>{error.message}</Notice>}
      {repos?.length === 0 && <p className="text-sm text-dim">Nothing here yet. Add the first repository above.</p>}
      {repos && repos.length > 0 && <ul className="divide-y divide-line border-y border-line">{repos.map((r) => <RepoRow key={r.id} repo={r} />)}</ul>}
    </div>
  );
}
