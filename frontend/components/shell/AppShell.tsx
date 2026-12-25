"use client";

import { BookOpen, Lock, Menu, Plus, Settings, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { IconButton, Skeleton } from "@/components/ui";
import { useRepos } from "@/lib/queries";
import { cn } from "@/lib/utils";
import Account from "./Account";
import Logo from "./Logo";

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors",
        active ? "bg-raised font-medium text-fg" : "text-soft hover:bg-raised/60 hover:text-fg",
      )}
    >
      {children}
    </Link>
  );
}

function Repositories({ pathname }: { pathname: string }) {
  const { data, isPending, isError } = useRepos();
  if (isPending) return <div className="space-y-2 px-2.5">{[70, 55, 80].map((w) => <div key={w} style={{ width: `${w}%` }}><Skeleton className="h-4" /></div>)}</div>;
  if (isError) return <p className="px-2.5 text-xs leading-5 text-dim">The list could not be loaded.</p>;
  if (!data.length) return <p className="px-2.5 text-xs leading-5 text-dim">Repositories you add appear here.</p>;
  return data.map((repo) => (
    <NavLink key={repo.id} href={`/repo/${repo.id}`} active={pathname.startsWith(`/repo/${repo.id}`)}>
      <span className="min-w-0 truncate" title={`${repo.owner}/${repo.name}`}>
        <span className="text-dim">{repo.owner}/</span>{repo.name}
      </span>
      {!repo.isPublic && <Lock className="ml-auto size-3.5 shrink-0 text-dim" aria-label="Private" />}
    </NavLink>
  ));
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const open = menuFor === pathname; // following a link closes the menu

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <a href="#main" className="sr-only z-50 rounded-md bg-brand px-4 py-2 text-black focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>

      <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-panel pr-2 pl-4 md:hidden">
        <Link href="/" className="flex items-center gap-2.5 font-semibold"><Logo className="size-6" /> RepoBrain</Link>
        <IconButton label="Open menu" className="size-10" onClick={() => setMenuFor(pathname)}><Menu className="size-5" /></IconButton>
      </header>

      {open && <button aria-label="Close menu" className="fixed inset-0 z-30 bg-black/60 md:hidden" onClick={() => setMenuFor(null)} />}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-line bg-panel transition-[translate,visibility] md:visible md:static md:w-60 md:translate-x-0",
          open ? "visible translate-x-0" : "invisible -translate-x-full",
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-5">
          <Link href="/" className="flex items-center gap-2.5 font-semibold"><Logo className="size-6" /> RepoBrain</Link>
          <IconButton label="Close menu" className="md:hidden" onClick={() => setMenuFor(null)}><X className="size-4" /></IconButton>
        </div>
        <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col px-2.5 pt-1">
          <NavLink href="/" active={pathname === "/"}><Plus className="size-4" /> Add repository</NavLink>
          <h2 className="mt-5 mb-1.5 px-2.5 text-xs font-medium text-dim">Repositories</h2>
          <div className="min-h-0 flex-1 overflow-y-auto pb-3"><Repositories pathname={pathname} /></div>
          <div className="border-t border-line py-2.5">
            <NavLink href="/settings" active={pathname === "/settings"}><Settings className="size-4" /> Settings</NavLink>
            <NavLink href="/docs" active={pathname === "/docs"}><BookOpen className="size-4" /> How it works</NavLink>
          </div>
        </nav>
        <div className="border-t border-line p-2.5"><Account /></div>
      </aside>

      <main id="main" className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
