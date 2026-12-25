"use client";

import { ExternalLink, Lock, RefreshCw, Star } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Skeleton } from "@/components/ui";
import { useRepo } from "@/lib/queries";
import { cn } from "@/lib/utils";
import ReindexButton from "./ReindexButton";

const TABS = [["Overview", ""], ["Chat", "/chat"], ["Code", "/code"], ["Insights", "/insights"]] as const;

export default function RepoHeader({ repoId }: { repoId: string }) {
  const pathname = usePathname();
  const { data: repo, isError } = useRepo(repoId);
  const base = `/repo/${repoId}`;
  const tab = TABS.find(([, path]) => pathname === base + path)?.[0] ?? "Overview";
  const name = repo && `${repo.owner}/${repo.name}`;

  useEffect(() => {
    if (!name) return;
    const title = `${tab} · ${name} · RepoBrain`;
    const apply = () => { if (document.title !== title) document.title = title; };
    apply();
    // Next.js writes the default title after each navigation, so put ours back.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [name, tab]);

  if (isError) return null;
  return (
    <header className="shrink-0 border-b border-line px-4 pt-3.5 md:px-6">
      <div className="flex h-8 items-center gap-3">
        {repo ? (
          <h1 className="flex min-w-0 items-center gap-2 text-[17px] font-semibold">
            <span className="truncate"><span className="font-normal text-soft">{repo.owner}/</span>{repo.name}</span>
            {!repo.isPublic && <Lock className="size-3.5 shrink-0 text-dim" aria-label="Private" />}
          </h1>
        ) : <Skeleton className="h-5 w-48" />}
        {!!repo?.stars && <span className="hidden items-center gap-1 text-xs text-dim sm:flex"><Star className="size-3.5" /> {repo.stars.toLocaleString("en")}</span>}
        <div className="ml-auto flex items-center gap-1">
          {repo?.status === "ready" && !repo.needsReindex && (
            <ReindexButton repo={repo} variant="ghost" className="h-8 px-2.5"><RefreshCw className="size-3.5" /><span className="hidden sm:inline">Re-index</span></ReindexButton>
          )}
          {repo && (
            <a href={repo.repoUrl} target="_blank" rel="noreferrer" className="flex h-8 items-center gap-2 rounded-md px-2.5 text-sm font-medium text-soft hover:bg-raised hover:text-fg">
              <ExternalLink className="size-3.5" /><span className="hidden sm:inline">GitHub</span>
            </a>
          )}
        </div>
      </div>
      <nav aria-label="Repository" className="mt-2 -mb-px flex gap-5 overflow-x-auto">
        {TABS.map(([label, path]) => (
          <Link
            key={label}
            href={base + path}
            aria-current={tab === label ? "page" : undefined}
            className={cn("border-b-2 py-2.5 text-sm transition-colors", tab === label ? "border-brand font-medium text-fg" : "border-transparent text-soft hover:text-fg")}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
