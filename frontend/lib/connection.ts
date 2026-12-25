import { useSyncExternalStore } from "react";

/** Whether the last request failed to reach the server at all. */
let down = false;
const listeners = new Set<() => void>();

export function setServerDown(value: boolean) {
  if (down === value) return;
  down = value;
  listeners.forEach((notify) => notify());
}

export const useServerDown = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => down,
    () => false,
  );
