"use client";

import { ArrowUp, History, Square, ThumbsDown, ThumbsUp, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Answer, { CodeChip } from "@/components/chat/Answer";
import Sessions from "@/components/chat/Sessions";
import { useChat } from "@/components/chat/useChat";
import CodeView, { CopyButton } from "@/components/CodeView";
import { Button, Dialog, IconButton, Notice } from "@/components/ui";
import { useActiveModel, useRepo } from "@/lib/queries";
import type { CodeRef, Message } from "@/lib/types";
import { cn } from "@/lib/utils";

const SUGGESTIONS = ["Give me a tour of the codebase", "How is the code organised?", "Which files should I read first?", "What changed in the latest commits?"];

function Reply({ message, streaming, onOpen, onRate }: { message: Message; streaming: boolean; onOpen: (ref: CodeRef) => void; onRate: (id: string, liked: boolean) => void }) {
  if (message.error) return <Notice>{message.content} {/API key|limit|quota|credit|model/i.test(message.content) && <Link href="/settings" className="font-medium underline underline-offset-2">Open settings</Link>}</Notice>;
  return (
    <div>
      {message.content ? <Answer text={message.content} onOpen={onOpen} /> : <p role="status" className="animate-pulse text-sm text-soft">{message.sources ? "Reading the code it found" : "Searching the code"}</p>}
      {!streaming && message.content && (
        <div className="mt-3 flex items-center gap-0.5">
          <CopyButton text={message.content} label="Copy answer" />
          <IconButton label="Good answer" aria-pressed={message.feedback === "up"} className={cn(message.feedback === "up" && "text-ok")} onClick={() => onRate(message.id, true)}><ThumbsUp className="size-4" /></IconButton>
          <IconButton label="Bad answer" aria-pressed={message.feedback === "down"} className={cn(message.feedback === "down" && "text-bad")} onClick={() => onRate(message.id, false)}><ThumbsDown className="size-4" /></IconButton>
          {!!message.sources?.length && (
            <details className="group ml-1.5 min-w-0 text-xs text-dim">
              <summary className="list-none rounded px-1.5 py-1 hover:text-fg">{message.sources.length} places searched</summary>
              <div className="flex flex-wrap gap-1.5 pt-2">{message.sources.map((s) => <CodeChip key={`${s.filePath}${s.lineStart}`} code={{ path: s.filePath, start: s.lineStart, end: s.lineEnd }} onOpen={onOpen} />)}</div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function Chat() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const starter = useSearchParams().get("q");
  const { data: repo } = useRepo(id);
  const model = useActiveModel();
  const { messages, sessionId, busy, send, stop, open, rate } = useChat(id);
  const [input, setInput] = useState("");
  const [file, setFile] = useState<CodeRef | null>(null);
  const [showSessions, setShowSessions] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const sentStarter = useRef<string | null>(null);

  const ask = useCallback((question: string) => {
    if (!question.trim()) return;
    follow.current = true;
    setInput("");
    setLoadError(null);
    send(question.trim());
  }, [send]);

  // Links like "Explain this file" arrive as ?q=. Ask once, then clean the address.
  useEffect(() => {
    if (!starter || sentStarter.current === starter) return;
    const timer = setTimeout(() => {
      sentStarter.current = starter;
      router.replace(`/repo/${id}/chat`);
      ask(starter);
    });
    return () => clearTimeout(timer);
  }, [starter, id, router, ask]);

  // Follow the answer, unless the reader has scrolled up.
  useEffect(() => {
    if (follow.current) scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages]);

  const openSession = (sid: string | null) => {
    setShowSessions(false);
    setFile(null);
    setLoadError(null);
    follow.current = true;
    open(sid).catch((e: Error) => setLoadError(e.message));
  };

  return (
    <div className="flex h-full">
      <div className="hidden w-60 shrink-0 border-r border-line lg:block"><Sessions repoId={id} activeId={sessionId} onOpen={openSession} /></div>
      <Dialog open={showSessions} onClose={() => setShowSessions(false)} title="Conversations"><div className="-m-2.5 h-[60vh]"><Sessions repoId={id} activeId={sessionId} onOpen={openSession} /></div></Dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto" onScroll={(e) => { const el = e.currentTarget; follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
          <div className="mx-auto max-w-3xl px-4 py-8 md:px-6">
            {loadError && <Notice>{loadError}</Notice>}
            {!messages.length && !loadError && (
              <div className="pt-6 md:pt-14">
                <h2 className="text-2xl font-semibold tracking-tight">What do you want to know about {repo?.name}?</h2>
                <p className="mt-2 text-soft">Answers come from the code and link to the lines they use.</p>
                <ul className="mt-7 grid gap-2.5 sm:grid-cols-2">
                  {SUGGESTIONS.map((s) => <li key={s}><button onClick={() => ask(s)} className="h-full w-full rounded-md border border-line bg-panel px-4 py-3 text-left text-sm text-soft hover:border-line-strong hover:text-fg">{s}</button></li>)}
                </ul>
              </div>
            )}
            <div className="space-y-7" aria-live="polite" aria-busy={busy}>
              {messages.map((m, i) => m.role === "user"
                ? <p key={m.id} className="ml-auto w-fit max-w-[85%] rounded-lg bg-raised px-4 py-2.5 text-[15px] leading-7 break-words whitespace-pre-wrap">{m.content}</p>
                : <Reply key={m.id} message={m} streaming={busy && i === messages.length - 1} onOpen={setFile} onRate={rate} />)}
            </div>
          </div>
        </div>

        <form className="mx-auto w-full max-w-3xl px-4 pb-4 md:px-6" onSubmit={(e) => { e.preventDefault(); if (!busy) ask(input); }}>
          <div className="rounded-lg border border-line-strong bg-panel focus-within:border-dim">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!busy) ask(input); } }}
              rows={1}
              maxLength={4000}
              placeholder="Ask about the code"
              aria-label="Your question"
              className="field-sizing-content block max-h-48 min-h-12 w-full resize-none bg-transparent px-4 pt-3.5 text-[15px] outline-none placeholder:text-dim"
            />
            <div className="flex items-center gap-1 p-2">
              <IconButton label="Conversations" className="lg:hidden" onClick={() => setShowSessions(true)}><History className="size-4" /></IconButton>
              <Link href="/settings" title="Change the AI model" className="min-w-0 truncate rounded px-2 py-1 text-xs text-dim hover:bg-raised hover:text-fg">{model ?? " "}</Link>
              {busy
                ? <Button className="ml-auto h-8 px-3" onClick={stop}><Square className="size-3 fill-current" /> Stop</Button>
                : <Button type="submit" variant="primary" aria-label="Send" className="ml-auto size-8 px-0" disabled={!input.trim()}><ArrowUp className="size-4" /></Button>}
            </div>
          </div>
        </form>
      </div>

      {file && (
        <div className="fixed inset-0 z-20 animate-appear bg-page xl:static xl:z-auto xl:w-[42%] xl:shrink-0 xl:border-l xl:border-line">
          <CodeView repoId={id} path={file.path} start={file.start} end={file.end} actions={<IconButton label="Close file" onClick={() => setFile(null)}><X className="size-4" /></IconButton>} />
        </div>
      )}
    </div>
  );
}

export default function ChatPage() {
  return <Suspense><Chat /></Suspense>;
}
