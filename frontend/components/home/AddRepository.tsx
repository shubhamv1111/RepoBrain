"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Github, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SignInButton } from "@/components/shell/Account";
import { Button, inputClass, Notice } from "@/components/ui";
import { api } from "@/lib/api";
import { useGitHubRepos, useMe } from "@/lib/queries";
import { cn } from "@/lib/utils";

export function useAddRepository() {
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

export default function AddRepository() {
  const me = useMe();
  const add = useAddRepository();
  const [url, setUrl] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [token, setToken] = useState("");
  const busy = add.isPending || add.isSuccess;
  // With private access from GitHub, a link is enough.
  const privateAccess = !!useGitHubRepos().data?.privateAccess;
  const needsToken = isPrivate && !privateAccess;

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (url.trim()) add.mutate({ url: url.trim(), token: needsToken ? token.trim() : undefined }); }}>
      <label htmlFor="repo-url" className="sr-only">GitHub repository link</label>
      <div className="flex items-center gap-2 rounded-xl border border-line-strong bg-panel p-1.5 pl-4 transition-[border-color,box-shadow] focus-within:border-brand focus-within:shadow-[0_0_0_3px_rgb(244_123_42/0.18)]">
        <Github className="size-4.5 shrink-0 text-dim" aria-hidden />
        <input id="repo-url" value={url} onChange={(e) => { setUrl(e.target.value); if (add.isError) add.reset(); }} placeholder="github.com/owner/repo" autoComplete="off" spellCheck={false} className="h-11 min-w-0 flex-1 bg-transparent px-1.5 text-[15px] outline-none placeholder:text-dim" />
        <Button type="submit" variant="primary" className="h-11 px-4 sm:px-5" busy={busy} disabled={!url.trim() || (needsToken && !token.trim())}>{busy ? "Adding" : "Add"}{!busy && <ArrowRight className="size-4" />}</Button>
      </div>

      {!privateAccess && (
        <label className="mt-3.5 inline-flex cursor-pointer items-center gap-2.5 text-sm text-soft hover:text-fg">
          <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} className="size-4 accent-brand" />
          <Lock className="size-3.5 text-dim" /> This is a private repository
        </label>
      )}

      {needsToken && (
        <div className="card mt-3 animate-rise p-4 md:p-5">
          {me.data?.user ? (
            <>
              <label htmlFor="gh-token" className="text-sm font-medium">GitHub access token</label>
              <input id="gh-token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_..." className={cn(inputClass, "mt-2 font-mono")} />
              <p className="mt-2.5 text-xs leading-5 text-dim">
                <a className="text-soft underline underline-offset-2 hover:text-fg" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Create a token</a>{" "}
                with read access to “Contents”. It is used for this download only and never stored. Or connect GitHub below and pick the repository from your list.
              </p>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-soft">Sign in with GitHub to pick it from your list. Only you will be able to open it.</p><SignInButton /></div>
          )}
        </div>
      )}
      {add.isError && <div className="mt-4"><Notice>{add.error.message}</Notice></div>}
    </form>
  );
}
