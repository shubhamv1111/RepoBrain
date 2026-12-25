"use client";

import { ChevronRight, FileCode2, Folder, FolderOpen, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { inputClass } from "@/components/ui";
import type { FileEntry } from "@/lib/types";
import { cn, fileName } from "@/lib/utils";

interface Node {
  name: string;
  path: string;
  children?: Node[];
}

function buildTree(files: FileEntry[]): Node[] {
  const root: Node = { name: "", path: "", children: [] };
  const folders = new Map([["", root]]);
  const folder = (path: string): Node => {
    let node = folders.get(path);
    if (!node) {
      node = { name: fileName(path), path, children: [] };
      folders.set(path, node);
      folder(path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "").children!.push(node);
    }
    return node;
  };
  for (const { path } of files) folder(path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "").children!.push({ name: fileName(path), path });
  for (const { children } of folders.values()) children!.sort((a, b) => Number(!!b.children) - Number(!!a.children) || a.name.localeCompare(b.name));
  return root.children!;
}

export default function FileTree({ files, selected, onSelect }: { files: FileEntry[]; selected?: string; onSelect: (path: string) => void }) {
  const tree = useMemo(() => buildTree(files), [files]);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState("");

  const row = (node: Node, depth: number): React.ReactNode => {
    // Folders that hold the open file start open.
    const open = toggled[node.path] ?? !!selected?.startsWith(`${node.path}/`);
    const Icon = !node.children ? FileCode2 : open ? FolderOpen : Folder;
    return (
      <li key={node.path}>
        <button
          onClick={() => (node.children ? setToggled((t) => ({ ...t, [node.path]: !open })) : onSelect(node.path))}
          aria-expanded={node.children ? open : undefined}
          aria-current={node.path === selected ? "true" : undefined}
          className={cn("flex h-7.5 w-full items-center gap-1.5 rounded-lg pr-2 text-left text-[13px]", node.path === selected ? "bg-raised text-fg" : "text-soft hover:bg-raised/60 hover:text-fg")}
          style={{ paddingLeft: 6 + depth * 14 }}
        >
          <ChevronRight className={cn("size-3.5 shrink-0 text-dim transition-transform", open && "rotate-90", !node.children && "invisible")} />
          <Icon className="size-3.5 shrink-0 text-dim" />
          <span className="truncate">{node.name}</span>
        </button>
        {node.children && open && <ul>{node.children.map((c) => row(c, depth + 1))}</ul>}
      </li>
    );
  };

  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = words.length ? files.filter((f) => words.every((w) => f.path.toLowerCase().includes(w))) : [];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative p-2.5">
        <Search className="pointer-events-none absolute top-1/2 left-5 size-3.5 -translate-y-1/2 text-dim" />
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a file" aria-label="Find a file" className={cn(inputClass, "h-9 pl-9 text-[13px]")} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-3">
        {!words.length ? <ul>{tree.map((n) => row(n, 0))}</ul> : (
          <ul>
            {matches.slice(0, 100).map(({ path }) => (
              <li key={path}>
                <button onClick={() => onSelect(path)} className={cn("w-full rounded px-2 py-1 text-left text-[13px] hover:bg-raised", path === selected && "bg-raised")}>
                  <span className="block truncate">{fileName(path)}</span><span className="block truncate text-xs text-dim">{path}</span>
                </button>
              </li>
            ))}
            {!matches.length && <li className="px-2 py-1 text-[13px] text-dim">No file matches.</li>}
          </ul>
        )}
      </div>
    </div>
  );
}
