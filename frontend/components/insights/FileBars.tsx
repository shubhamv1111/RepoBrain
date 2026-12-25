import Link from "next/link";
import { Panel } from "@/components/ui";
import type { FileValue } from "@/lib/types";
import { codeHref, fileName } from "@/lib/utils";

export default function FileBars({ repoId, title, note, unit, files, empty }: { repoId: string; title: string; note: string; unit: string; files: FileValue[]; empty: string }) {
  const max = Math.max(...files.map((f) => f.value), 1);
  return (
    <Panel title={title} aside={<span className="text-xs text-dim">{note}</span>}>
      {!files.length && <p className="p-5 text-sm text-soft">{empty}</p>}
      <ul className="p-3">
        {files.map((f) => (
          <li key={f.filePath}>
            <Link href={codeHref(repoId, { path: f.filePath })} title={f.filePath} className="block rounded-lg px-2.5 py-2 transition-colors hover:bg-raised/70">
              <span className="flex justify-between gap-4 text-[13px]"><span className="truncate font-mono">{fileName(f.filePath)}</span><span className="shrink-0 text-dim tabular-nums">{f.value.toLocaleString("en")} {f.value === 1 ? unit : `${unit}s`}</span></span>
              <span className="mt-2 block h-1.5 rounded-full bg-raised" aria-hidden><span className="block h-full rounded-full bg-brand/70" style={{ width: `${(f.value / max) * 100}%` }} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
