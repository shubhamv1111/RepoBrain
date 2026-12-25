"use client";

import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CopyButton, useHighlight } from "@/components/CodeView";
import type { CodeRef } from "@/lib/types";
import { fileName, lineLabel } from "@/lib/utils";

const CITATION = /\[\[(.+?):(\d+)(?:\s*-\s*(\d+))?\]\]/g;

/** Turn [[path:1-9]] into links that the renderer below shows as buttons. */
function prepare(text: string): string {
  return text
    .replace(CITATION, (_, path: string, start: string, end?: string) => {
      const label = fileName(path).replace(/[[\]\\]/g, "\\$&");
      const target = encodeURIComponent(path.trim()).replace(/[()]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
      return `[${label}](#cite/${target}/${start}/${end ?? start})`;
    })
    .replace(/\[\[[^\n]*$/, ""); // a citation that is still being streamed
}

export function CodeChip({ code, onOpen }: { code: CodeRef; onOpen: (ref: CodeRef) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(code)}
      title={`${code.path}, lines ${lineLabel(code)}`}
      className="mx-0.5 inline-flex max-w-full items-baseline rounded-md border border-line-strong bg-raised px-1.5 transition-colors align-baseline font-mono text-xs leading-5 text-soft hover:border-brand hover:text-fg"
    >
      <span className="truncate">{fileName(code.path)}</span><span className="text-dim">:{lineLabel(code)}</span>
    </button>
  );
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const html = useHighlight(code, language);
  const style = "overflow-x-auto p-4 font-mono text-[13px] leading-[1.6]";
  return (
    <div className="my-4 overflow-hidden rounded-xl border border-line bg-panel">
      <div className="flex h-8 items-center justify-between border-b border-line pl-4 text-xs text-dim">{language || "text"}<CopyButton text={code} label="Copy code" className="size-8" /></div>
      {html ? <pre className={style} dangerouslySetInnerHTML={{ __html: html }} /> : <pre className={style}>{code}</pre>}
    </div>
  );
}

export default memo(function Answer({ text, onOpen }: { text: string; onOpen: (ref: CodeRef) => void }) {
  return (
    <div className="prose-rb">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href = "", children }) {
            if (!href.startsWith("#cite/")) return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
            const [, path, start, end] = href.split("/");
            return <CodeChip code={{ path: decodeURIComponent(path), start: Number(start), end: Number(end) }} onOpen={onOpen} />;
          },
          pre({ node }) {
            const code = node?.children[0];
            if (code?.type !== "element") return null;
            const className = code.properties.className;
            const language = Array.isArray(className) ? String(className[0]).replace("language-", "") : "";
            const child = code.children[0];
            return <CodeBlock language={language} code={child?.type === "text" ? child.value.replace(/\n$/, "") : ""} />;
          },
        }}
      >
        {prepare(text)}
      </ReactMarkdown>
    </div>
  );
});
