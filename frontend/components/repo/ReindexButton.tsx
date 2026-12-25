"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ComponentProps } from "react";
import { Button, Dialog, inputClass, Notice } from "@/components/ui";
import { api } from "@/lib/api";
import type { RepoOverview } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Fetch the latest code. Private repositories ask for a token, because none is stored. */
export default function ReindexButton({ repo, children, ...button }: { repo: RepoOverview } & ComponentProps<typeof Button>) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");

  const reindex = useMutation({
    mutationFn: () => api.reindex(repo.id, token.trim() || undefined),
    onSuccess: async () => {
      setOpen(false);
      setToken("");
      queryClient.removeQueries({ queryKey: ["insights", repo.id] });
      queryClient.removeQueries({ queryKey: ["file", repo.id] });
      await queryClient.invalidateQueries({ queryKey: ["repo", repo.id] });
    },
    onError: () => setOpen(true),
  });

  return (
    <>
      <Button {...button} busy={reindex.isPending} onClick={() => (repo.isPublic ? reindex.mutate() : setOpen(true))}>{children}</Button>
      <Dialog open={open} onClose={() => { setOpen(false); reindex.reset(); }} title="Re-index repository">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); reindex.mutate(); }}>
          {!repo.isPublic && (
            <div>
              <label htmlFor="reindex-token" className="text-sm font-medium">GitHub access token</label>
              <input id="reindex-token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} className={cn(inputClass, "mt-2 font-mono")} />
              <p className="mt-2 text-xs text-dim">Needed again because RepoBrain does not store it.</p>
            </div>
          )}
          {reindex.isError && <Notice>{reindex.error.message}</Notice>}
          <Button type="submit" variant="primary" className="w-full" busy={reindex.isPending} disabled={!repo.isPublic && !token.trim()}>
            {repo.isPublic ? "Try again" : "Re-index"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}
