"use client";

import { Code2, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, inputClass, Panel } from "@/components/ui";
import type { DependencyGraph, GraphNode } from "@/lib/types";
import { cn, codeHref, fileName, plural } from "@/lib/utils";

const ROW = 44; // px, shared by the file rows and the lines drawn to them
const SHOWN = 10;

const folderOf = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);

/** Curves from each row of a column to the middle of the selected file. */
function Links({ rows, height, side }: { rows: number; height: number; side: "in" | "out" }) {
  const top = (height - rows * ROW) / 2;
  const middle = height / 2;
  return (
    <svg aria-hidden width="48" height={height} className="shrink-0 text-line-strong" fill="none" stroke="currentColor" strokeWidth="1.5">
      {Array.from({ length: rows }, (_, i) => {
        const y = top + i * ROW + ROW / 2;
        return <path key={i} d={side === "in" ? `M0 ${y}C24 ${y} 24 ${middle} 48 ${middle}` : `M0 ${middle}C24 ${middle} 24 ${y} 48 ${y}`} />;
      })}
    </svg>
  );
}

function Column({ title, files, empty, onSelect, all, onAll }: { title: string; files: string[]; empty: string; onSelect: (path: string) => void; all: boolean; onAll: () => void }) {
  const shown = all ? files : files.slice(0, SHOWN);
  return (
    <div className="relative min-w-0 flex-1">
      <h3 className="mb-2 text-xs font-medium text-dim lg:sr-only">{title}</h3>
      {!files.length && <p className="text-sm leading-6 text-dim">{empty}</p>}
      <ul>
        {shown.map((path) => (
          <li key={path} style={{ height: ROW }} className="flex items-center">
            <button type="button" onClick={() => onSelect(path)} title={path} className="w-full min-w-0 rounded-lg border border-line bg-raised px-3 py-1 text-left transition-colors hover:border-brand">
              <span className="block truncate font-mono text-xs leading-4">{fileName(path)}</span><span className="block truncate text-[11px] leading-4 text-dim">{folderOf(path) || "top folder"}</span>
            </button>
          </li>
        ))}
      </ul>
      {files.length > SHOWN && <Button variant="ghost" className="mt-1 h-8 w-full lg:absolute lg:top-full lg:left-0" onClick={onAll}>{all ? "Show fewer" : `Show all ${files.length}`}</Button>}
    </div>
  );
}

/** Pick a file, see what uses it on the left and what it uses on the right. */
export default function Connections({ repoId, graph, selected, onSelect }: { repoId: string; graph: DependencyGraph; selected: string | null; onSelect: (path: string) => void }) {
  const [filter, setFilter] = useState("");
  const [allFor, setAllFor] = useState<string | null>(null);
  const support = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n.support])), [graph]);

  if (!graph.nodes.length) return <Panel><p className="p-5 text-sm leading-6 text-soft">No imports between files were found. This view supports Python, JavaScript and TypeScript.</p></Panel>;

  const node: GraphNode = graph.nodes.find((n) => n.id === selected) ?? graph.nodes[0];
  const missing = selected && node.id !== selected;
  const codeFirst = (a: string, b: string) => Number(support.get(a)) - Number(support.get(b)) || a.localeCompare(b);
  const usedBy = graph.edges.filter((e) => e.target === node.id).map((e) => e.source).sort(codeFirst);
  const uses = graph.edges.filter((e) => e.source === node.id).map((e) => e.target).sort(codeFirst);

  const all = allFor === node.id;
  const rows = (files: string[]) => (all ? files.length : Math.min(files.length, SHOWN));
  const height = Math.max(rows(usedBy), rows(uses), 3) * ROW;
  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const list = graph.nodes.filter((n) => (words.length ? words.every((w) => n.id.toLowerCase().includes(w)) : !n.support)).slice(0, 60);
  const toggle = () => setAllFor(all ? null : node.id);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <Panel title="Files" aside={<span className="text-xs text-dim">Most used first</span>}>
        <div className="relative p-2.5">
          <Search className="pointer-events-none absolute top-1/2 left-5 size-3.5 -translate-y-1/2 text-dim" />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a file" aria-label="Find a file" className={cn(inputClass, "h-9 pl-9 text-[13px]")} />
        </div>
        <ul className="max-h-52 overflow-y-auto px-1.5 pb-2 lg:max-h-[520px]">
          {list.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => onSelect(n.id)} title={n.id} aria-current={n.id === node.id ? "true" : undefined} className={cn("flex w-full items-baseline gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors", n.id === node.id ? "bg-raised text-fg" : "text-soft hover:bg-raised/60 hover:text-fg")}>
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{n.id}</span><span className="text-xs text-dim tabular-nums" title={`Used by ${plural(n.usedBy, "file")}`}>{n.usedBy}</span>
              </button>
            </li>
          ))}
          {!list.length && <li className="px-2.5 py-1.5 text-[13px] text-dim">No connected file matches.</li>}
        </ul>
      </Panel>

      <Panel>
        {missing && <p className="border-b border-line px-5 py-3 text-sm text-soft"><span className="font-mono text-xs">{selected}</span> has no imports to or from other files. Showing the most used file instead.</p>}
        <div className="hidden border-b border-line px-5 py-3 text-sm font-semibold lg:grid lg:grid-cols-3 lg:gap-12">
          <h3>Used by {usedBy.length}</h3><h3 className="text-center">Selected file</h3><h3 className="text-right">Uses {uses.length}</h3>
        </div>
        <div className={cn("flex flex-col gap-5 p-5 lg:flex-row", Math.max(usedBy.length, uses.length) > SHOWN && "lg:pb-14", "lg:items-center lg:gap-0")}>
          <div className="order-2 min-w-0 flex-1 lg:order-1"><Column title={`Used by ${plural(usedBy.length, "file")}`} files={usedBy} empty="No other file imports it. It may be where the program starts." onSelect={onSelect} all={all} onAll={toggle} /></div>
          <div className="hidden lg:order-2 lg:block"><Links rows={rows(usedBy)} height={height} side="in" /></div>
          <div className="order-1 min-w-0 flex-1 rounded-xl border border-brand/60 bg-page p-4 shadow-[0_0_0_4px_rgb(244_123_42/0.08)] lg:order-3">
            <p className="font-mono text-sm font-medium break-all">{fileName(node.id)}</p>
            <p className="mt-1 font-mono text-xs break-all text-dim">{folderOf(node.id)}</p>
            <p className="mt-2 text-xs text-soft">{plural(node.lines, "line")}</p>
            <Link href={codeHref(repoId, { path: node.id })} className="mt-3 inline-flex h-8 items-center gap-2 rounded-lg border border-line-strong bg-raised px-3 text-xs font-medium hover:border-dim"><Code2 className="size-3.5" /> Open in Code</Link>
          </div>
          <div className="hidden lg:order-4 lg:block"><Links rows={rows(uses)} height={height} side="out" /></div>
          <div className="order-3 min-w-0 flex-1 lg:order-5"><Column title={`Uses ${plural(uses.length, "file")}`} files={uses} empty="It imports no other file of this repository." onSelect={onSelect} all={all} onAll={toggle} /></div>
        </div>
      </Panel>
    </div>
  );
}
