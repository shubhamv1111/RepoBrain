import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Message } from "@/lib/types";

const newId = () => Math.random().toString(36).slice(2);

/** One conversation: send questions, stream answers, open saved sessions. */
export function useChat(repoId: string) {
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<Message[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
  }, []);
  useEffect(() => () => abort.current?.abort(), []);

  const send = useCallback(async (question: string) => {
    if (abort.current) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);

    const answerId = newId();
    const update = (change: (m: Message) => Message) => {
      if (!controller.signal.aborted) setMessages((all) => all.map((m) => (m.id === answerId ? change(m) : m)));
    };
    setMessages((all) => [...all, { id: newId(), role: "user", content: question }, { id: answerId, role: "assistant", content: "" }]);

    try {
      let finished = false;
      for await (const event of api.ask(repoId, question, sessionId, controller.signal)) {
        if (event.type === "sources") update((m) => ({ ...m, sources: event.sources }));
        if (event.type === "token") update((m) => ({ ...m, content: m.content + event.text }));
        if (event.type === "error") throw new Error(event.message);
        if (event.type === "done") {
          finished = true;
          update((m) => ({ ...m, id: event.messageId, content: event.answer }));
          setSessionId(event.sessionId);
          queryClient.invalidateQueries({ queryKey: ["sessions", repoId] });
        }
      }
      if (!finished) throw new Error("The connection was lost. Please try again.");
    } catch (error) {
      update((m) => ({ ...m, content: (error as Error).message, sources: undefined, error: true }));
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setBusy(false);
      }
    }
  }, [repoId, sessionId, queryClient]);

  const open = useCallback(async (id: string | null) => {
    stop();
    const loaded = id ? (await api.session(id)).messages : [];
    setSessionId(id);
    setMessages(loaded);
  }, [stop]);

  const rate = useCallback(async (messageId: string, liked: boolean) => {
    if (!sessionId) return;
    await api.feedback(messageId, sessionId, liked);
    setMessages((all) => all.map((m) => (m.id === messageId ? { ...m, feedback: liked ? "up" : "down" } : m)));
  }, [sessionId]);

  return { messages, sessionId, busy, send, stop, open, rate };
}
