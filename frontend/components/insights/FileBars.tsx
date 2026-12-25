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
            <Link href={codeHref(repoId, { path: f.filePath })} title={f.filePath} className="block rounded px-2 py-1.5 hover:bg-raised">
              <span className="flex justify-between gap-4 text-[13px]"><span className="truncate font-mono">{fileName(f.filePath)}</span><span className="shrink-0 text-dim tabular-nums">{f.value.toLocaleString("en")} {f.value === 1 ? unit : `${unit}s`}</span></span>
              <span className="mt-1.5 block h-1 rounded-full bg-line" aria-hidden><span className="block h-full rounded-full bg-soft/60" style={{ width: `${(f.value / max) * 100}%` }} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
