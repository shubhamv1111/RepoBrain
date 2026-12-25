"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Dialog, IconButton, Notice } from "@/components/ui";
import { api } from "@/lib/api";
import { toast } from "@/lib/toast";
import type { RepoCard } from "@/lib/types";

/** Take a repository out of the library, after saying exactly what is lost. */
export default function RemoveButton({ repo }: { repo: RepoCard }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: () => api.removeRepo(repo.id),
    onSuccess: () => {
      setOpen(false);
      toast(`${repo.name} was removed`);
      queryClient.removeQueries({ queryKey: ["repo", repo.id] });
      queryClient.removeQueries({ queryKey: ["sessions", repo.id] });
      return queryClient.invalidateQueries({ queryKey: ["repos"] });
    },
  });
  return (
    <>
      <IconButton label={`Remove ${repo.name}`} onClick={() => setOpen(true)}><Trash2 className="size-4" /></IconButton>
      <Dialog open={open} onClose={() => { setOpen(false); remove.reset(); }} title={`Remove ${repo.name}?`}>
        <p className="text-sm leading-6 text-soft">
          Your conversations about it are deleted{repo.isPublic ? "" : ", together with the stored copy of the code"}. The repository on GitHub is not touched, and you can add it again.
        </p>
        {remove.isError && <div className="mt-4"><Notice>{remove.error.message}</Notice></div>}
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={() => setOpen(false)}>Keep it</Button>
          <Button variant="danger" busy={remove.isPending} onClick={() => remove.mutate()}>Remove</Button>
        </div>
      </Dialog>
    </>
  );
}
