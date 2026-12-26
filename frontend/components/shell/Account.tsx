"use client";

import { BookOpen, FolderGit2, Github, KeyRound, Library, LogOut, Menu as MenuIcon, MonitorSmartphone, Settings, type LucideIcon } from "lucide-react";
import { signIn, signOut } from "next-auth/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button, Dialog, Skeleton } from "@/components/ui";
import Menu, { menuItem } from "@/components/ui/Menu";
import { useMe } from "@/lib/queries";

function GoogleMark() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

const BENEFITS: [LucideIcon, string][] = [
  [MonitorSmartphone, "Your repositories and conversations, on every device. What you have added so far moves with you."],
  [KeyRound, "Save your own OpenAI, Claude or Gemini key, encrypted."],
  [FolderGit2, "With GitHub: pick from your own repositories. Private ones open only for you."],
];

const go = (provider: "github" | "google", returnTo: string, scope?: string) =>
  signIn(provider, { redirectTo: returnTo }, scope ? { scope } : undefined);

/** Sign in with GitHub, or connect it to the current account, with or without private repositories. */
export function GitHubConnect({ label = "Continue with GitHub", variant = "secondary", returnTo, disabled, onStart }: { label?: string; variant?: "primary" | "secondary"; returnTo?: string; disabled?: boolean; onStart?: () => void }) {
  const [includePrivate, setIncludePrivate] = useState(true);
  const [busy, setBusy] = useState(false);
  const start = () => {
    setBusy(true);
    onStart?.();
    // GitHub offers no read-only access to private repositories; "repo" is the only choice.
    go("github", returnTo ?? window.location.href, `read:user user:email${includePrivate ? " repo" : ""}`).catch(() => setBusy(false));
  };
  return (
    <div>
      <Button variant={variant} className="h-11 w-full" busy={busy} disabled={disabled} onClick={start}>{!busy && <Github className="size-4" />} {label}</Button>
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-sm text-soft hover:text-fg">
        <input type="checkbox" checked={includePrivate} onChange={(e) => setIncludePrivate(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-brand" />
        <span>Include my private repositories
          {includePrivate && <span className="mt-1 block text-xs leading-5 text-dim">GitHub will ask for “full control”, because it has no read-only option for this. RepoBrain only reads the ones you open.</span>}
        </span>
      </label>
    </div>
  );
}

export function SignInButton({ variant = "secondary", className, returnTo, children = "Sign in" }: { variant?: "primary" | "secondary"; className?: string; returnTo?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"github" | "google" | null>(null);

  return (
    <>
      <Button variant={variant} className={className} onClick={() => setOpen(true)}>{children}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Sign in to RepoBrain">
        <ul className="mb-6 space-y-3.5">
          {BENEFITS.map(([Icon, text]) => <li key={text} className="flex gap-3 text-sm leading-6 text-soft"><Icon className="mt-1 size-4 shrink-0 text-brand" />{text}</li>)}
        </ul>
        <GitHubConnect variant="primary" returnTo={returnTo} disabled={busy === "google"} onStart={() => setBusy("github")} />
        <div className="my-5 flex items-center gap-3 text-xs text-dim before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or</div>
        <Button className="h-11 w-full" busy={busy === "google"} disabled={!!busy} onClick={() => { setBusy("google"); go("google", returnTo ?? window.location.href).catch(() => setBusy(null)); }}>
          {busy !== "google" && <GoogleMark />} Continue with Google
        </Button>
      </Dialog>
    </>
  );
}

export default function Account() {
  const { data } = useMe();
  if (!data) return <Skeleton className="size-8 rounded-full" />;

  const { name = "", email = null, image = null } = data.user ?? {};
  const avatar = image ? (
    // eslint-disable-next-line @next/next/no-img-element -- a tiny avatar from the sign-in provider
    <img src={image} alt="" referrerPolicy="no-referrer" className="size-7 rounded-full" />
  ) : data.user ? (
    <span className="flex size-7 items-center justify-center rounded-full bg-line-strong text-xs font-semibold">{name[0]?.toUpperCase()}</span>
  ) : <MenuIcon className="size-5" />;

  return (
    <div className="flex items-center gap-2">
      {!data.user && <SignInButton className="h-8 px-3" />}
      <Menu label={data.user ? "Account" : "Menu"} trigger={avatar} className="px-1" panelClassName="right-0 w-60">
        {data.user && (
          <div className="mb-1.5 border-b border-line px-2.5 pt-1 pb-2.5 text-sm">
            <p className="truncate font-medium">{name}</p>
            {email && email !== name && <p className="truncate text-xs text-dim">{email}</p>}
          </div>
        )}
        <Link href="/" className={menuItem}><Library className="size-4" /> Repositories</Link>
        <Link href="/settings" className={menuItem}><Settings className="size-4" /> AI model and keys</Link>
        <Link href="/docs" className={menuItem}><BookOpen className="size-4" /> How it works</Link>
        {data.user && <button type="button" data-close className={menuItem} onClick={() => signOut({ redirectTo: "/" })}><LogOut className="size-4" /> Sign out</button>}
      </Menu>
    </div>
  );
}
