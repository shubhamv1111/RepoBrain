"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui";
import { SessionsSkeleton } from "@/components/ui/skeletons";
import { api } from "@/lib/api";
import { useSessions } from "@/lib/queries";
import { cn, timeAgo } from "@/lib/utils";

export default function Sessions({ repoId, activeId, onOpen }: { repoId: string; activeId: string | null; onOpen: (id: string | null) => void }) {
  const { data, isError } = useSessions(repoId);
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: api.deleteSession,
    onSuccess: (_, id) => {
      if (id === activeId) onOpen(null);
      queryClient.invalidateQueries({ queryKey: ["sessions", repoId] });
    },
  });

  return (
    <div className="flex h-full flex-col">
      <div className="p-2.5"><Button className="w-full" onClick={() => onOpen(null)}><Plus className="size-4" /> New chat</Button></div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
        {isError && <p className="px-2 text-xs text-dim">Conversations could not be loaded.</p>}
        {!data && !isError && <SessionsSkeleton />}
        {data?.length === 0 && <p className="px-2 pt-1 text-xs leading-5 text-dim">Your conversations about this repository are saved here.</p>}
        {data?.map((s) => (
          <div key={s.id} className={cn("group flex items-center rounded-lg pr-1 transition-colors", s.id === activeId ? "bg-raised" : "hover:bg-raised/60")}>
            <button className="min-w-0 flex-1 px-2.5 py-2 text-left" onClick={() => onOpen(s.id)}>
              <span className="block truncate text-[13px]">{s.title}</span><span className="text-xs text-dim">{timeAgo(s.updatedAt)}</span>
            </button>
            <IconButton label={`Delete “${s.title}”`} className="size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-bad" onClick={() => window.confirm(`Delete “${s.title}”? This cannot be undone.`) && remove.mutate(s.id)}><Trash2 className="size-3.5" /></IconButton>
          </div>
        ))}
      </div>
    </div>
  );
}
