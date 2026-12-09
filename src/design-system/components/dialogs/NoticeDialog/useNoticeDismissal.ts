import { useCallback, useSyncExternalStore } from "react";

/**
 * **A notice's dismissal, remembered for a while** — kept in `localStorage`
 * under the caller's key as the time it was dismissed (epoch milliseconds).
 * Dismissed, the notice stays closed for the given number of days in every tab
 * and window and after a restart, then opens again on the next load; a new
 * dismissal starts a new span. A missing, unreadable or future-dated value is
 * not a dismissal. Where `localStorage` refuses (a locked-down browser) the
 * dismissal lasts the page's life instead.
 *
 * Nothing runs at module scope, so a pre-render may import it under Node.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const listeners = new Map<string, Set<() => void>>();

/** Keys dismissed where storage refused them — for the page's life. */
const remembered = new Set<string>();

const storage = (): Storage | undefined => {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

const dismissedAt = (key: string): number | undefined => {
  try {
    const value = storage()?.getItem(key);
    if (value == null || !/^\d+$/.test(value)) return undefined;
    const at = Number(value);
    return Number.isSafeInteger(at) ? at : undefined;
  } catch {
    return undefined;
  }
};

const notify = (key: string) => {
  for (const listener of listeners.get(key) ?? []) listener();
};

/** Whether the notice under `key` was dismissed less than `days` days before `now`. */
export const isNoticeDismissed = (key: string, days: number, now: number = Date.now()): boolean => {
  if (remembered.has(key)) return true;
  const at = dismissedAt(key);
  if (at === undefined) return false;
  const elapsed = now - at;
  return elapsed >= 0 && elapsed < days * DAY_MS;
};

/** Dismisses the notice under `key` from `now`, and tells every reader of it. */
export const dismissNotice = (key: string, now: number = Date.now()): void => {
  const local = storage();
  if (local === undefined) remembered.add(key);
  else {
    try {
      local.setItem(key, String(now));
    } catch {
      remembered.add(key);
    }
  }
  notify(key);
};

/**
 * For `useSyncExternalStore`: woken by a dismissal in this page and by the
 * window's `storage` event, so a dismissal in another tab closes it here.
 */
export const subscribeToNotice = (key: string, listener: () => void): (() => void) => {
  const own = listeners.get(key) ?? new Set();
  own.add(listener);
  listeners.set(key, own);
  const onStorage = (event: StorageEvent) => {
    // A `null` key is another tab's `localStorage.clear()`.
    if (event.key === key || event.key === null) listener();
  };
  const target = typeof window === "undefined" ? undefined : window;
  target?.addEventListener("storage", onStorage);
  return () => {
    own.delete(listener);
    if (own.size === 0) listeners.delete(key);
    target?.removeEventListener("storage", onStorage);
  };
};

/** Forgets the in-memory dismissals (where storage refused) — a test's reset. */
export const forgetNoticeDismissals = (): void => {
  const keys = [...remembered];
  remembered.clear();
  for (const key of keys) notify(key);
};

/** The server draws no dialog: a pre-render counts the notice dismissed. */
const dismissedOnTheServer = () => true;

/**
 * **Whether to show a notice** — `dismissed` until `days` days after `dismiss()`,
 * under `key` (the app's own: `app.betaNotice`). Open the notice with
 * `open={!dismissed}` and `onDismiss={dismiss}`.
 */
export function useNoticeDismissal(key: string, days: number): { dismissed: boolean; dismiss: () => void } {
  const subscribe = useCallback((listener: () => void) => subscribeToNotice(key, listener), [key]);
  const dismissed = useSyncExternalStore(subscribe, () => isNoticeDismissed(key, days), dismissedOnTheServer);
  const dismiss = useCallback(() => dismissNotice(key), [key]);
  return { dismissed, dismiss };
}
