"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import RemoveButton from "@/components/repo/RemoveButton";
import { SignInButton } from "@/components/shell/Account";
import { Button, inputClass, Message, Notice, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe, useRepos } from "@/lib/queries";
import type { RepoCard } from "@/lib/types";
import { cn, languageName, plural, timeAgo } from "@/lib/utils";

function useAddRepository() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ url, token }: { url: string; token?: string }) => api.addRepo(url, token),
    onSuccess: ({ repoId }) => {
      router.push(`/repo/${repoId}`);
      queryClient.invalidateQueries({ queryKey: ["repos"], refetchType: "none" }); // refetch on the next visit, not mid-way
    },
  });
}

function AddRepository() {
  const me = useMe();
  const add = useAddRepository();
  const [url, setUrl] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [token, setToken] = useState("");

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (url.trim()) add.mutate({ url: url.trim(), token: isPrivate ? token.trim() : undefined }); }}>
      <label htmlFor="repo-url" className="sr-only">GitHub repository link</label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <input
          id="repo-url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="github.com/owner/repo"
          autoComplete="off"
          spellCheck={false}
          className={cn(inputClass, "h-12 shrink-0 px-4 font-mono text-[15px] sm:w-auto sm:flex-1")}
        />
        <Button type="submit" variant="primary" className="h-12 px-6" busy={add.isPending || add.isSuccess} disabled={!url.trim() || (isPrivate && !token.trim())}>
          Add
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

const EXAMPLES = [
  ["expressjs/cors", "A small Node.js middleware"],
  ["pallets/itsdangerous", "A Python library for signed data"],
  ["tj/commander.js", "A command-line toolkit for Node.js"],
] as const;

const STEPS = [
  ["Get the picture", "A short summary, the main parts, and the files to read first."],
  ["Read and ask", "Browse the code, or ask how something works. Answers link to the exact lines."],
  ["Look closer", "See which files depend on each other, what looks risky and what keeps changing."],
] as const;

function RepoRow({ repo }: { repo: RepoCard }) {
  const about = [repo.language && languageName(repo.language), repo.files > 0 && plural(repo.files, "file"), repo.indexedAt && `read ${timeAgo(repo.indexedAt)}`].filter(Boolean).join(" · ");
  const state = repo.status === "failed" ? <span className="text-bad">Could not be read</span>
    : repo.needsReindex ? <span className="text-warn">Needs to be read again</span>
    : repo.status !== "ready" ? <span className="text-brand">Being read now</span>
    : about;
  return (
    <li className="group relative flex items-center gap-3 px-4 py-4 hover:bg-raised/40 md:px-5">
      <div className="min-w-0 flex-1">
        <Link href={`/repo/${repo.id}`} className="flex items-center gap-2 font-medium group-hover:text-brand after:absolute after:inset-0">
          <span className="truncate"><span className="font-normal text-soft">{repo.owner}/</span>{repo.name}</span>
          {!repo.isPublic && <Lock className="size-3.5 shrink-0 text-dim" aria-label="Private" />}
        </Link>
        {repo.description && <p className="mt-1 truncate text-sm text-soft">{repo.description}</p>}
        <p className="mt-1 text-xs text-dim">{state}</p>
      </div>
      <div className="relative z-10"><RemoveButton repo={repo} /></div>
    </li>
  );
}

function Welcome() {
  const add = useAddRepository();
  return (
    <div className="mx-auto max-w-3xl px-5 pt-14 pb-16 md:pt-24">
      <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-[40px] md:leading-[1.15]">Understand any GitHub repository</h1>
      <p className="mt-3.5 mb-8 max-w-xl leading-7 text-soft">Paste a link. In a few seconds you see what it does and where to start reading, and you can ask questions about the code.</p>
      <AddRepository />

      <h2 className="mt-12 mb-3 text-sm font-semibold">Or try one of these</h2>
      <ul className="grid gap-2.5 sm:grid-cols-3">
        {EXAMPLES.map(([name, about]) => (
          <li key={name}>
            <button type="button" disabled={add.isPending || add.isSuccess} onClick={() => add.mutate({ url: name })} className="h-full w-full rounded-lg border border-line bg-panel px-4 py-3.5 text-left hover:border-line-strong disabled:opacity-60">
              <span className="block truncate text-sm font-medium">{name}</span><span className="mt-1 block text-xs leading-5 text-dim">{about}</span>
            </button>
          </li>
        ))}
      </ul>
      {add.isError && <div className="mt-4"><Notice>{add.error.message}</Notice></div>}

      <h2 className="mt-16 mb-5 text-sm font-semibold">What happens next</h2>
      <ol className="grid gap-7 sm:grid-cols-3">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="border-t border-line-strong pt-4"><p className="text-sm font-medium"><span className="mr-2 text-brand tabular-nums">{i + 1}</span>{title}</p><p className="mt-1.5 text-sm leading-6 text-soft">{text}</p></li>
        ))}
      </ol>
    </div>
  );
}

export default function HomePage() {
  const { data: repos, error, refetch } = useRepos();
  if (error) return <Message title="Your repositories could not be loaded" action={<Button onClick={() => refetch()}>Try again</Button>}>{error.message}</Message>;
  if (!repos) return <div className="mx-auto max-w-3xl space-y-4 px-5 pt-14" role="status" aria-label="Loading"><Skeleton className="h-9 w-64" /><Skeleton className="h-12" /><Skeleton className="h-64" /></div>;
  if (!repos.length) return <Welcome />;
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <h1 className="text-2xl font-semibold tracking-tight">Your repositories</h1>
      <p className="mt-2 mb-6 text-soft">Open one, or paste a GitHub link to add another.</p>
      <AddRepository />
      <ul className="mt-9 divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">{repos.map((r) => <RepoRow key={r.id} repo={r} />)}</ul>
    </div>
  );
}
