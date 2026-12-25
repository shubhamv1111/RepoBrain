"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconButton, Notice, Skeleton } from "@/components/ui";
import { useFile } from "@/lib/queries";
import { cn } from "@/lib/utils";

const LINE = 21; // px, keeps line numbers, code and the marked range aligned

export function useHighlight(code: string, language: string): string | null {
  const [result, setResult] = useState<{ code: string; html: string | null }>();
  useEffect(() => {
    let live = true;
    import("@/lib/highlight").then(({ highlight }) => live && setResult({ code, html: highlight(code, language) }));
    return () => { live = false; };
  }, [code, language]);
  return result?.code === code ? result.html : null;
}

export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <IconButton label={copied ? "Copied" : label} className={className} onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}>
      {copied ? <Check className="size-4 text-ok" /> : <Copy className="size-4" />}
    </IconButton>
  );
}

/** A file from the index, with an optional marked line range scrolled into view. */
export default function CodeView({ repoId, path, start, end, actions, context }: { repoId: string; path: string; start?: number; end?: number; actions?: React.ReactNode; context?: React.ReactNode }) {
  const { data, error } = useFile(repoId, path);
  const scroller = useRef<HTMLDivElement>(null);
  const html = useHighlight(data?.content ?? "", data?.language ?? "text");
  const numbers = useMemo(() => Array.from({ length: data?.lines ?? 0 }, (_, i) => i + 1).join("\n"), [data?.lines]);

  useEffect(() => {
    if (data && scroller.current) scroller.current.scrollTop = start ? Math.max(0, (start - 4) * LINE) : 0;
  }, [data, start]);

  const folder = path.slice(0, path.lastIndexOf("/") + 1);
  const code = "block py-3 font-mono text-[13px] whitespace-pre";
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line pr-2 pl-4">
        <p className="min-w-0 flex-1 truncate font-mono text-[13px]" title={path}><span className="text-dim">{folder}</span>{path.slice(folder.length)}</p>
        {data && <span className="hidden text-xs text-dim sm:block">{data.lines} lines</span>}
        {data && <CopyButton text={data.content} label="Copy file" />}
        {actions}
      </div>
      {context}
      {error ? (
        <div className="p-4"><Notice>{error.message}</Notice></div>
      ) : !data ? (
        <div className="space-y-2.5 p-4">{[60, 85, 40, 70, 55].map((w) => <div key={w} style={{ width: `${w}%` }}><Skeleton className="h-4" /></div>)}</div>
      ) : (
        <div ref={scroller} className="min-h-0 flex-1 overflow-auto" tabIndex={0} aria-label={`Contents of ${path}`}>
          <div className="relative flex min-w-max" style={{ lineHeight: `${LINE}px` }}>
            {start && (
              <div aria-hidden className="absolute inset-x-0 border-l-2 border-brand bg-brand/10" style={{ top: 12 + (start - 1) * LINE, height: ((end ?? start) - start + 1) * LINE }} />
            )}
            <pre aria-hidden className={cn(code, "sticky left-0 border-r border-line bg-page px-3 text-right text-dim select-none")}>{numbers}</pre>
            {html ? <pre className={cn(code, "relative px-4")} dangerouslySetInnerHTML={{ __html: html }} /> : <pre className={cn(code, "relative px-4")}>{data.content}</pre>}
          </div>
        </div>
      )}
    </div>
  );
}
