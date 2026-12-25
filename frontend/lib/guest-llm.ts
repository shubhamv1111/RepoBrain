import { useSyncExternalStore } from "react";
import type { LLMChoice } from "./types";

/**
 * AI choice of a visitor who is not signed in. It lives in sessionStorage, so
 * a typed API key disappears when the tab closes.
 */
const KEY = "repobrain.llm";
const listeners = new Set<() => void>();
let cached: { raw: string | null; value: LLMChoice | undefined } = { raw: null, value: undefined };

export function getGuestLLM(): LLMChoice | undefined {
  const raw = sessionStorage.getItem(KEY);
  if (raw !== cached.raw) cached = { raw, value: raw ? (JSON.parse(raw) as LLMChoice) : undefined };
  return cached.value;
}

export function setGuestLLM(choice: LLMChoice | undefined) {
  if (choice) sessionStorage.setItem(KEY, JSON.stringify(choice));
  else sessionStorage.removeItem(KEY);
  listeners.forEach((notify) => notify());
}

export function useGuestLLM(): LLMChoice | undefined {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    getGuestLLM,
    () => undefined,
  );
}
