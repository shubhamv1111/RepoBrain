"use client";

import { PanelLeft } from "lucide-react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import CodeView from "@/components/CodeView";
import FileTree from "@/components/repo/FileTree";
import { Button, IconButton } from "@/components/ui";
import { useRepo } from "@/lib/queries";
import { cn, codeHref } from "@/lib/utils";

function Browser() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { data: repo } = useRepo(id);
  const [browsing, setBrowsing] = useState(false); // phones show the list or the file

  if (!repo) return null;
  const readme = repo.files.find((f) => /^readme/i.test(f.path)) ?? repo.files[0];
  const path = params.get("path") ?? readme.path;
  const [start, end] = (params.get("lines") ?? "").split("-").map((n) => Number(n) || undefined);

  const open = (next: string) => {
    setBrowsing(false);
    router.push(codeHref(id, { path: next }), { scroll: false });
  };
  return (
    <div className="flex h-full">
      <div className={cn("w-full shrink-0 border-r border-line md:block md:w-64", !browsing && "hidden")}>
        <FileTree files={repo.files} selected={path} onSelect={open} />
      </div>
      <div className={cn("min-w-0 flex-1 md:block", browsing && "hidden")}>
        <CodeView repoId={id} path={path} start={start} end={end} actions={
          <>
            <Button variant="ghost" className="hidden h-8 px-2.5 sm:inline-flex" onClick={() => router.push(`/repo/${id}/chat?q=${encodeURIComponent(`Explain what ${path} does and what uses it.`)}`)}>Explain</Button>
            <IconButton label="Show files" className="md:hidden" onClick={() => setBrowsing(true)}><PanelLeft className="size-4" /></IconButton>
          </>
        } />
      </div>
    </div>
  );
}

export default function CodePage() {
  return <Suspense><Browser /></Suspense>;
}
