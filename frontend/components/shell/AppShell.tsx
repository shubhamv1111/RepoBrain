"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useServerDown } from "@/lib/connection";
import Toaster from "@/components/ui/Toaster";
import Account from "./Account";
import CommandMenu from "./CommandMenu";
import Logo from "./Logo";
import RepoSwitcher from "./RepoSwitcher";

/** The top bar on every page: where you are on the left, your account on the right. */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const repoId = usePathname().match(/^\/repo\/([^/]+)/)?.[1];
  const serverDown = useServerDown();
  return (
    <div className="flex h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded-md bg-brand px-4 py-2 text-black focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <header className="flex h-14 shrink-0 items-center gap-1.5 border-b border-line bg-panel px-4 md:px-6">
        <Link href="/" aria-label="RepoBrain, home" className="flex shrink-0 items-center gap-2.5 font-semibold">
          <Logo className="size-6" /><span className={repoId ? "hidden md:inline" : undefined}>RepoBrain</span>
        </Link>
        {repoId && <><span aria-hidden className="ml-1.5 text-lg font-light text-line-strong">/</span><RepoSwitcher repoId={repoId} /></>}
        <div className="ml-auto flex shrink-0 items-center gap-2.5"><CommandMenu repoId={repoId} /><Account /></div>
      </header>
      {serverDown && (
        <p role="status" className="flex shrink-0 items-center justify-center gap-2.5 border-b border-line bg-raised px-4 py-2 text-sm text-soft">
          <Loader2 className="size-3.5 animate-spin" /> Connecting to the server. If it was asleep, this can take a minute.
        </p>
      )}
      <main id="main" className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
      <Toaster />
    </div>
  );
}
