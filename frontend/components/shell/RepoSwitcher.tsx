"use client";

import { Check, ChevronsUpDown, Lock, Plus } from "lucide-react";
import Link from "next/link";
import { Skeleton } from "@/components/ui";
import OwnerAvatar from "@/components/ui/OwnerAvatar";
import Menu, { menuItem } from "@/components/ui/Menu";
import { useRepo, useRepos } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Shows which repository is open and lets the visitor switch to another one of theirs. */
export default function RepoSwitcher({ repoId }: { repoId: string }) {
  const { data: repo } = useRepo(repoId);
  const { data: repos } = useRepos();
  return (
    <Menu
      label="Switch repository"
      panelClassName="left-0 w-72 max-w-[calc(100vw-5rem)]"
      trigger={
        <>
          {repo && <OwnerAvatar key={repo.owner} owner={repo.owner} className="hidden size-6 rounded-md sm:block" />}
          {!repo ? <Skeleton className="h-4 w-32" /> : <span className="truncate"><span className="hidden text-soft sm:inline">{repo.owner}/</span><span className="font-semibold">{repo.name}</span></span>}
          {repo?.isPublic === false && <Lock className="size-3.5 shrink-0 text-dim" aria-label="Private" />}
          <ChevronsUpDown className="size-3.5 shrink-0 text-dim" />
        </>
      }
    >
      {!!repos?.length && (
        <ul className="max-h-80 overflow-y-auto">
          {repos.map((r) => (
            <li key={r.id}>
              <Link href={`/repo/${r.id}`} className={cn(menuItem, r.id === repoId && "text-fg")} aria-current={r.id === repoId ? "true" : undefined}>
                <span className="min-w-0 flex-1 truncate"><span className="text-dim">{r.owner}/</span>{r.name}</span>
                {r.id === repoId && <Check className="size-4 shrink-0 text-brand" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/" className={cn(menuItem, repos?.length && "mt-1.5 border-t border-line pt-3")}><Plus className="size-4" /> Add or manage repositories</Link>
    </Menu>
  );
}
