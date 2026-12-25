import { useSyncExternalStore } from "react";

export interface Toast {
  id: number;
  text: string;
}

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const NONE: Toast[] = [];

function change(next: Toast[]) {
  toasts = next;
  listeners.forEach((notify) => notify());
}

/** Confirm something that finished, in the corner of the screen. */
export function toast(text: string) {
  const id = nextId++;
  change([...toasts.slice(-2), { id, text }]);
  setTimeout(() => change(toasts.filter((t) => t.id !== id)), 4000);
}

export const useToasts = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => toasts,
    () => NONE,
  );
