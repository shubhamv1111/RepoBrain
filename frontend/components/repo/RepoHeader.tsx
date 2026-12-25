"use client";

import { ExternalLink, RefreshCw } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useRepo } from "@/lib/queries";
import { cn } from "@/lib/utils";
import ReindexButton from "./ReindexButton";

const TABS = [["Overview", ""], ["Code", "/code"], ["Chat", "/chat"], ["Insights", "/insights"]] as const;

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
  const action = "h-8 px-2.5 text-soft";
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-line bg-panel px-4 md:px-6">
      <h1 className="sr-only">{name ? `${name}: ${tab}` : tab}</h1>
      <nav aria-label="Repository" className="-mb-px flex min-w-0 flex-1 gap-5 overflow-x-auto [scrollbar-width:none]">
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
      {repo?.status === "ready" && !repo.needsReindex && (
        <ReindexButton repo={repo} variant="ghost" className={action} title="Fetch the latest code"><RefreshCw className="size-3.5" /><span className="hidden sm:inline">Update</span></ReindexButton>
      )}
      {repo && (
        <a href={repo.repoUrl} target="_blank" rel="noreferrer" title="Open on GitHub" className="flex h-8 items-center gap-2 rounded-md px-2.5 text-sm font-medium text-soft hover:bg-raised hover:text-fg">
          <ExternalLink className="size-3.5" /><span className="hidden sm:inline">GitHub</span>
        </a>
      )}
    </div>
  );
}
