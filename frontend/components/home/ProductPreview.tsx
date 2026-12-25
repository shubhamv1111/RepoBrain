import { FileCode2 } from "lucide-react";
import Logo from "@/components/shell/Logo";

const LINES: [number, string, boolean][] = [
  [163, "if (method === 'OPTIONS') {", true],
  [164, "  // preflight", true],
  [165, "  headers.push(configureOrigin(options, req));", true],
  [166, "  headers.push(configureCredentials(options))", true],
  [167, "  headers.push(configureMethods(options))", true],
];

/** What an answer looks like: a question, the reply, and the cited lines. */
export default function ProductPreview() {
  return (
    <div role="img" aria-label="Example: a question about expressjs/cors, answered with a link to the exact lines of code" className="card overflow-hidden text-left shadow-2xl">
      <div className="flex h-10 items-center gap-2 border-b border-line px-4 text-xs text-dim"><span className="text-soft">expressjs/<span className="font-medium text-fg">cors</span></span><span className="ml-auto">Chat</span></div>
      <div className="space-y-4 p-4 sm:p-5">
        <p className="ml-auto w-fit animate-rise rounded-2xl rounded-br-md bg-raised px-3.5 py-2 text-sm">What happens on a preflight request?</p>
        <div className="flex animate-rise gap-3 [animation-delay:0.25s]">
          <Logo className="mt-0.5 size-6 shrink-0" />
          <p className="text-sm leading-6 text-fg/90">It collects the CORS headers, applies them, and ends the response with status 204. <span className="rounded border border-brand/60 bg-brand/10 px-1.5 font-mono text-xs text-brand">index.js:163-180</span></p>
        </div>
        <div className="animate-rise overflow-hidden rounded-lg border border-line bg-page [animation-delay:0.5s]">
          <p className="flex items-center gap-2 border-b border-line px-3 py-2 font-mono text-xs text-soft"><FileCode2 className="size-3.5 text-dim" /> lib/index.js</p>
          <div className="overflow-hidden py-2 font-mono text-[11px] leading-5">
            {LINES.map(([n, code, marked]) => <p key={n} className={marked ? "border-l-2 border-brand bg-brand/10 whitespace-pre" : "border-l-2 border-transparent whitespace-pre"}><span className="inline-block w-10 pr-3 text-right text-dim">{n}</span>{code}</p>)}
          </div>
        </div>
      </div>
    </div>
  );
}
