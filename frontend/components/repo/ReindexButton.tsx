"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ComponentProps } from "react";
import { Button, Dialog, inputClass, Notice } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe } from "@/lib/queries";
import type { RepoOverview } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Fetch the latest code. A private repository needs GitHub connected, or a token. */
export default function ReindexButton({ repo, children, ...button }: { repo: RepoOverview } & ComponentProps<typeof Button>) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const github = useMe().data?.user?.github;
  const needsToken = !repo.isPublic && !github;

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
      <Button {...button} busy={reindex.isPending} onClick={() => (needsToken ? setOpen(true) : reindex.mutate())}>{children}</Button>
      <Dialog open={open} onClose={() => { setOpen(false); reindex.reset(); }} title="Update repository">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); reindex.mutate(); }}>
          {!repo.isPublic && (
            <div>
              <label htmlFor="reindex-token" className="text-sm font-medium">GitHub access token</label>
              <input id="reindex-token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} className={cn(inputClass, "mt-2 font-mono")} />
              <p className="mt-2 text-xs text-dim">{github ? "GitHub did not let us read it with your account. A token for this repository also works." : "Needed again because RepoBrain does not store it. With GitHub connected you can skip this."}</p>
            </div>
          )}
          {reindex.isError && <Notice>{reindex.error.message}</Notice>}
          <Button type="submit" variant="primary" className="w-full" busy={reindex.isPending} disabled={needsToken && !token.trim()}>
            {reindex.isError ? "Try again" : "Update"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}
