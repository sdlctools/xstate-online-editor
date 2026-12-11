/**
 * **The page's title and heading** — what a screen tells the shell
 * about the page it is, so a screen reader hears where it is.
 *
 * The shell (`Layout.tsx`) owns the page's structure: it renders the
 * document's `<title>`, names the `main` landmark and renders the page's one
 * `h1`, visually hidden. The screen's name comes from its route's `handle`
 * (`routeHandle.ts`); a screen adds only what the route cannot know:
 *
 * | Hook | Called by | What it tells the shell |
 * | --- | --- | --- |
 * | `usePageTitle(detail)` | a screen with a record or a tab open | its name — "Appearance — Settings — xstate-online-editor" |
 * | `usePageTitle(detail, { alone: true })` | a screen that is its record (Runtime v2 is the project open) | its name in the screen's place — "Draft — xstate-online-editor" |
 * | `useOwnPageHeading()` | a screen whose design has a visible title | it renders the page's `h1` itself, so the shell's hidden one steps aside |
 *
 * Both are no-ops outside the shell, so a screen test that mounts the screen
 * alone needs no provider. The state is a small external store read with
 * `useSyncExternalStore` — written from a layout effect, so a screen reports on mount and withdraws on
 * unmount, and nothing in the shell re-renders on a screen's own renders.
 */

import { createContext, useContext, useLayoutEffect } from "react";

export type PageTitleStore = {
  subscribe: (onStoreChange: () => void) => () => void;
  /** The open record's name, or `undefined`. */
  getDetail: () => string | undefined;
  /** The record's name stands in for the screen's (`usePageTitle`'s `alone`). */
  getDetailAlone: () => boolean;
  /** How many mounted screens render their own `h1` (one, or none). */
  getOwnHeadings: () => number;
  setDetail: (detail: string | undefined, alone?: boolean) => void;
  acquireHeading: () => void;
  releaseHeading: () => void;
};

export const createPageTitleStore = (): PageTitleStore => {
  let detail: string | undefined;
  let detailAlone = false;
  let ownHeadings = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());

  return {
    subscribe: (onStoreChange) => {
      listeners.add(onStoreChange);
      return () => {
        listeners.delete(onStoreChange);
      };
    },
    getDetail: () => detail,
    getDetailAlone: () => detailAlone,
    getOwnHeadings: () => ownHeadings,
    setDetail: (next, alone = false) => {
      const nextAlone = next !== undefined && alone;
      if (next === detail && nextAlone === detailAlone) return;
      detail = next;
      detailAlone = nextAlone;
      emit();
    },
    acquireHeading: () => {
      ownHeadings += 1;
      emit();
    },
    releaseHeading: () => {
      ownHeadings -= 1;
      emit();
    },
  };
};

/** The shell's store; `null` outside the shell, where the hooks do nothing. */
export const PageTitleContext = createContext<PageTitleStore | null>(null);

/**
 * **The open record's name, for the page title** — an item, a document, a
 * Settings tab. `undefined` (still reading,
 * or no record) leaves the screen's own name alone. Call it above a screen's
 * early returns, with whatever it knows so far.
 *
 * `alone`: the name stands in for the screen's rather than before it — "Draft — xstate-online-editor", not "Draft — Runtime v2 —
 * xstate-online-editor" — for a screen whose visible `h1` is the record's name, so the title, the `main` landmark's name and the
 * heading agree. While the name is unknown the screen's own stands, as ever.
 */
export const usePageTitle = (detail: string | undefined, { alone = false }: { alone?: boolean } = {}): void => {
  const store = useContext(PageTitleContext);
  const shown = detail === undefined || detail.trim() === "" ? undefined : detail;
  useLayoutEffect(() => {
    if (store === null) return;
    store.setDetail(shown, alone);
    return () => store.setDetail(undefined);
  }, [store, shown, alone]);
};

/**
 * **This screen renders the page's `h1`** — its visible title. Call it in the
 * component that renders the heading, so a loading or missing state (which
 * has none) still gets the shell's.
 */
export const useOwnPageHeading = (): void => {
  const store = useContext(PageTitleContext);
  useLayoutEffect(() => {
    if (store === null) return;
    store.acquireHeading();
    return () => store.releaseHeading();
  }, [store]);
};
