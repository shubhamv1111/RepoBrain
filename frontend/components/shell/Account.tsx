"use client";

import { Github, LogOut } from "lucide-react";
import { signIn, signOut } from "next-auth/react";
import { useState } from "react";
import { Button, Dialog, IconButton, Skeleton } from "@/components/ui";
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

export function SignInButton({ variant = "secondary", className }: { variant?: "primary" | "secondary"; className?: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const start = (provider: "github" | "google") => {
    setBusy(provider);
    // Come back to the page the visitor was on.
    signIn(provider, { redirectTo: window.location.href }).catch(() => setBusy(null));
  };

  return (
    <>
      <Button variant={variant} className={className} onClick={() => setOpen(true)}>Sign in</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Sign in to RepoBrain">
        <p className="mb-5 text-sm leading-6 text-soft">
          Signing in keeps your API key and conversations on every device, and lets you add private repositories.
          Public repositories work without it.
        </p>
        <div className="grid gap-2.5">
          <Button className="h-11" busy={busy === "github"} disabled={!!busy} onClick={() => start("github")}>
            {busy !== "github" && <Github className="size-4" />} Continue with GitHub
          </Button>
          <Button className="h-11" busy={busy === "google"} disabled={!!busy} onClick={() => start("google")}>
            {busy !== "google" && <GoogleMark />} Continue with Google
          </Button>
        </div>
      </Dialog>
    </>
  );
}

export default function Account() {
  const { data } = useMe();
  if (!data) return <Skeleton className="h-9" />;
  if (!data.user) return <SignInButton className="w-full" />;

  const { name, email, image } = data.user;
  return (
    <div className="flex items-center gap-2.5 pl-1.5">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- a tiny avatar from the sign-in provider
        <img src={image} alt="" referrerPolicy="no-referrer" className="size-7 rounded-full" />
      ) : (
        <span className="flex size-7 items-center justify-center rounded-full bg-raised text-xs font-semibold">{name[0]?.toUpperCase()}</span>
      )}
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-medium">{name}</p>
        {email && email !== name && <p className="truncate text-xs text-dim">{email}</p>}
      </div>
      <IconButton label="Sign out" onClick={() => signOut({ redirectTo: "/" })}><LogOut className="size-4" /></IconButton>
    </div>
  );
}
