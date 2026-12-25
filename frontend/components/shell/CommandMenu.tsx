"use client";

import { BookOpen, ChartNoAxesColumn, CornerDownLeft, FileCode2, FolderGit2, Library, MessageSquare, Search, Settings, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRepo, useRepos } from "@/lib/queries";
import { askHref, cn, codeHref, fileName } from "@/lib/utils";

interface Item {
  group: string;
  label: string;
  detail?: string;
  href: string;
  icon: LucideIcon;
}

function useItems(repoId: string | undefined, query: string): Item[] {
  const { data: repos } = useRepos();
  const { data: repo } = useRepo(repoId ?? "", !!repoId);
  return useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (text: string) => words.every((w) => text.toLowerCase().includes(w));
    const items: Item[] = [];
    if (repo?.files.length) {
      const first = repo.readingPath.map((s) => s.path);
      const files = words.length ? repo.files.map((f) => f.path).filter(matches).sort((a, b) => Number(matches(fileName(b))) - Number(matches(fileName(a))) || a.length - b.length) : first;
      items.push(...files.slice(0, 7).map((path) => ({ group: words.length ? "Files" : "Read these first", label: fileName(path), detail: path, href: codeHref(repo.id, { path }), icon: FileCode2 })));
      if (query.trim()) items.push({ group: "Ask", label: query.trim(), detail: `Ask about ${repo.name}`, href: askHref(repo.id, query.trim()), icon: MessageSquare });
      const base = `/repo/${repo.id}`;
      const pages: [string, string, LucideIcon][] = [["Connections", `${base}/insights?view=connections`, ChartNoAxesColumn], ["Possible issues", `${base}/insights?view=issues`, ChartNoAxesColumn], ["Activity and commits", `${base}/insights?view=activity`, ChartNoAxesColumn]];
      items.push(...pages.filter(([label]) => matches(label)).map(([label, href, icon]) => ({ group: "Insights", label, href, icon })));
    }
    items.push(...(repos ?? []).filter((r) => r.id !== repoId && matches(`${r.owner}/${r.name}`)).slice(0, 6).map((r) => ({ group: "Repositories", label: r.name, detail: r.owner, href: `/repo/${r.id}`, icon: FolderGit2 })));
    const pages: [string, string, LucideIcon][] = [["Your repositories", "/", Library], ["AI model and keys", "/settings", Settings], ["How it works", "/docs", BookOpen]];
    items.push(...pages.filter(([label]) => matches(label)).map(([label, href, icon]) => ({ group: "Go to", label, href, icon })));
    return items;
  }, [repos, repo, repoId, query]);
}

function Palette({ repoId, onClose }: { repoId?: string; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const items = useItems(repoId, query);
  const current = Math.min(index, items.length - 1);

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const go = (item?: Item) => {
    if (!item) return;
    onClose();
    router.push(item.href);
  };
  return (
    <div className="animate-appear">
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search className="size-4.5 shrink-0 text-dim" />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="command-list"
          aria-activedescendant={items.length ? `command-${current}` : undefined}
          aria-label="Search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setIndex((current + 1) % Math.max(items.length, 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setIndex((current - 1 + items.length) % Math.max(items.length, 1)); }
            if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); go(items[current]); }
          }}
          placeholder={repoId ? "Find a file, or type a question" : "Find a repository or page"}
          className="h-14 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-dim"
        />
        <kbd className="hidden rounded border border-line-strong px-1.5 text-[11px] leading-5 text-dim sm:block">Esc</kbd>
      </div>
      <ul ref={list} id="command-list" role="listbox" aria-label="Results" className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
        {items.map((item, i) => (
          <li key={`${item.group}${item.href}`} role="presentation">
            {item.group !== items[i - 1]?.group && <p className="px-3 pt-3 pb-1.5 text-xs font-medium text-dim first:pt-1">{item.group}</p>}
            <button type="button" role="option" id={`command-${i}`} aria-selected={i === current} tabIndex={-1} onMouseMove={() => setIndex(i)} onClick={() => go(item)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm", i === current ? "bg-raised text-fg" : "text-soft")}>
              <item.icon className={cn("size-4 shrink-0", i === current ? "text-brand" : "text-dim")} />
              <span className="truncate">{item.label}</span>
              {item.detail && <span className="min-w-0 flex-1 truncate text-right text-xs text-dim">{item.detail}</span>}
              {i === current && <CornerDownLeft className={cn("size-3.5 shrink-0 text-dim", !item.detail && "ml-auto")} />}
            </button>
          </li>
        ))}
        {!items.length && <li className="px-3 py-8 text-center text-sm text-dim">Nothing matches “{query}”.</li>}
      </ul>
    </div>
  );
}

/** Jump to any file, repository or page, or ask a question, from the keyboard (Ctrl K). */
export default function CommandMenu({ repoId }: { repoId?: string }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <>
      <button type="button" aria-label="Search" onClick={() => setOpen(true)} className="flex h-9 items-center gap-2.5 rounded-lg px-2 text-sm text-dim hover:bg-raised hover:text-fg md:w-60 md:border md:border-line md:bg-page md:px-3 md:hover:border-line-strong">
        <Search className="size-4" /><span className="hidden md:inline">Search</span><kbd className="ml-auto hidden rounded border border-line-strong px-1.5 text-[11px] leading-5 md:block">Ctrl K</kbd>
      </button>
      <dialog ref={dialog} aria-label="Search" onClose={() => setOpen(false)} onClick={(e) => e.target === dialog.current && setOpen(false)} className="mt-[12vh]! w-[calc(100vw-2rem)] max-w-xl overflow-hidden rounded-2xl border border-line-strong bg-panel text-fg shadow-2xl">
        {open && <Palette repoId={repoId} onClose={() => setOpen(false)} />}
      </dialog>
    </>
  );
}
