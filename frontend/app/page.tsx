"use client";

import { BookOpenText, CloudOff, Loader2, Lock, MessagesSquare, Network, type LucideIcon } from "lucide-react";
import Link from "next/link";
import AddRepository, { useAddRepository } from "@/components/home/AddRepository";
import GitHubRepos from "@/components/home/GitHubRepos";
import ProductPreview from "@/components/home/ProductPreview";
import RemoveButton from "@/components/repo/RemoveButton";
import { SignInButton } from "@/components/shell/Account";
import { Button, Message, Notice } from "@/components/ui";
import OwnerAvatar from "@/components/ui/OwnerAvatar";
import { HomeSkeleton } from "@/components/ui/skeletons";
import { useMe, useRepos } from "@/lib/queries";
import type { RepoCard } from "@/lib/types";
import { cn, LANGUAGE_COLORS, languageName, plural, timeAgo } from "@/lib/utils";

const EXAMPLES = [
  ["expressjs/cors", "A small Node.js middleware"],
  ["pallets/itsdangerous", "A Python library for signed data"],
  ["tj/commander.js", "A command-line toolkit for Node.js"],
] as const;

const STEPS: [string, string, LucideIcon][] = [
  ["Get the picture", "A short summary, the main parts, and the files to read first.", BookOpenText],
  ["Read and ask", "Browse the code, or ask how something works. Answers link to the exact lines.", MessagesSquare],
  ["Look closer", "See which files depend on each other, what looks risky and what keeps changing.", Network],
];

function State({ repo }: { repo: RepoCard }) {
  const pill = (tone: string, text: string) => <span className={cn("rounded-full px-2.5 py-1 font-medium", tone)}>{text}</span>;
  if (repo.status === "failed") return pill("bg-bad/12 text-bad", "Could not be read");
  if (repo.needsReindex) return pill("bg-warn/12 text-warn", "Needs to be read again");
  if (repo.status !== "ready") return pill("flex items-center gap-1.5 bg-brand/12 text-brand", "Being read now");
  return (
    <>
      {repo.language && <span className="flex items-center gap-1.5 text-soft"><span aria-hidden className="size-2.5 rounded-full" style={{ background: LANGUAGE_COLORS[repo.language] ?? "#6d727c" }} />{languageName(repo.language)}</span>}
      <span>{plural(repo.files, "file")}</span>
      {repo.indexedAt && <span className="ml-auto">{timeAgo(repo.indexedAt)}</span>}
    </>
  );
}

function RepoTile({ repo, index }: { repo: RepoCard; index: number }) {
  return (
    <li className="card card-link group relative flex animate-rise flex-col p-5" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}>
      <div className="flex gap-3.5">
        <OwnerAvatar owner={repo.owner} />
        <div className="min-w-0 flex-1">
          <Link href={`/repo/${repo.id}`} className="block after:absolute after:inset-0 after:rounded-xl"><span className="flex items-center gap-2 font-semibold"><span className="truncate">{repo.name}</span>{!repo.isPublic && <Lock className="size-3.5 shrink-0 text-dim" aria-label="Private" />}</span></Link>
          <p className="truncate text-sm text-dim">{repo.owner}</p>
        </div>
        <div className="relative z-10 -mt-1.5 -mr-1.5 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100"><RemoveButton repo={repo} /></div>
      </div>
      <p className="mt-3.5 line-clamp-2 min-h-12 text-sm leading-6 text-soft">{repo.description || "No description on GitHub."}</p>
      <div className="mt-4 flex items-center gap-4 border-t border-line pt-3.5 text-xs text-dim"><State repo={repo} /></div>
    </li>
  );
}

function Examples({ className }: { className?: string }) {
  const add = useAddRepository();
  const busy = add.isPending || add.isSuccess;
  return (
    <section className={className}>
      <h2 className="mb-4 text-sm font-semibold">Or try one of these</h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {EXAMPLES.map(([name, about]) => (
          <li key={name}>
            <button type="button" disabled={busy} onClick={() => add.mutate({ url: name })} className="card card-link flex h-full w-full items-center gap-3.5 p-4 text-left disabled:opacity-60">
              <OwnerAvatar owner={name.split("/")[0]} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{name}</span><span className="mt-0.5 block text-xs leading-5 text-dim">{about}</span></span>
              {busy && add.variables?.url === name && <Loader2 className="size-4 animate-spin text-brand" />}
            </button>
          </li>
        ))}
      </ul>
      {add.isError && <div className="mt-4"><Notice>{add.error.message}</Notice></div>}
    </section>
  );
}

function Welcome() {
  return (
    <div className="relative">
      <div aria-hidden className="dots pointer-events-none absolute inset-x-0 top-0 h-[420px]" />
      <div className="relative mx-auto max-w-6xl px-5 pt-12 pb-16 md:px-6 md:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-14">
          <div className="min-w-0 animate-rise">
            <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-[52px] md:leading-[1.08]">Understand any GitHub repository</h1>
            <p className="mt-5 mb-8 max-w-xl text-[17px] leading-8 text-soft">Paste a link. In a few seconds you see what it does and where to start reading, and you can ask questions about the code.</p>
            <AddRepository />
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-6"><p className="text-sm text-soft">Looking for your own code?</p><SignInButton>Choose from my GitHub</SignInButton></div>
          </div>
          <div className="min-w-0"><ProductPreview /></div>
        </div>

        <Examples className="mt-16" />

        <section className="mt-16">
          <h2 className="mb-6 text-sm font-semibold">What happens next</h2>
          <ol className="grid gap-8 sm:grid-cols-3">
            {STEPS.map(([title, text, Icon], i) => (
              <li key={title} className="border-t border-line-strong pt-5"><Icon className="size-5 text-brand" /><p className="mt-3.5 font-medium">{i + 1}. {title}</p><p className="mt-1.5 text-sm leading-6 text-soft">{text}</p></li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { data: repos, error, refetch } = useRepos();
  const { data: me } = useMe();
  if (error) return <Message icon={CloudOff} title="Your repositories could not be loaded" action={<Button onClick={() => refetch()}>Try again</Button>}>{error.message}</Message>;
  if (!repos || !me) return <HomeSkeleton />;
  if (!repos.length && !me.user) return <Welcome />;
  return (
    <div className="mx-auto max-w-5xl px-5 py-10 md:py-14">
      <h1 className="text-[28px] font-semibold tracking-tight">{repos.length ? "Your repositories" : "Add your first repository"}</h1>
      <p className="mt-1.5 mb-7 text-soft">{me.user ? "Paste any GitHub link, or choose one of your own below." : "Open one, or paste a GitHub link to add another."}</p>
      <AddRepository />
      {repos.length > 0 && (
        <section className="mt-10" aria-labelledby="library">
          <h2 id="library" className={me.user ? "mb-4 text-lg font-semibold" : "sr-only"}>Opened in RepoBrain</h2>
          <ul className="grid gap-4 sm:grid-cols-2">{repos.map((r, i) => <RepoTile key={r.id} repo={r} index={i} />)}</ul>
        </section>
      )}
      {me.user && <div className="mt-12"><GitHubRepos library={repos} /></div>}
      {!repos.length && <Examples className="mt-12" />}
    </div>
  );
}
