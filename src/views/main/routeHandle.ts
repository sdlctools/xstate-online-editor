import type { UIMatch } from "react-router";

/**
 * What a route may tell the shell through its `handle` (react-router's
 * per-route data, read by `Layout.tsx` with `useMatches`). Optional: a route
 * with no handle gets the shell it always had.
 */
export type ShellHandle = {
  /**
   * The screen's name — a catalog key (`pages.*`). The shell makes the page
   * title of it ("Settings — xstate-online-editor"), names the `main`
   * landmark by it and renders it as the page's `h1`. It is also the
   * screen's identity: a navigation between two routes with the same title
   * (a Settings tab to another) stays on the screen and leaves the focus
   * where it was.
   */
  title?: string;
  /**
   * `"collapsed"`: the screen needs the room — it opens with the sidebar
   * narrowed to its rail of icons, whatever the reader's standing choice
   * (`sidebarState.ts`). `"expanded"`: the opposite — it opens wide,
   * whatever that choice. They can toggle it there; leaving the screen
   * restores their own. A parent route's request covers its children.
   */
  sidebar?: "collapsed" | "expanded";
  /**
   * The folder whose contents alone fill the sidebar (its sub-folders and
   * screens, without the folder row itself or the rest of the tree), with
   * every folder in it open — a folder id from `navFolders.ts`. No shipped
   * route is scoped today.
   */
  sidebarScope?: string;
  /**
   * The screen's description — a catalog key — for its
   * `<meta name="description">`. Absent: the app's own
   * (`app.description`).
   */
  description?: string;
};

const handleOf = (match: UIMatch): ShellHandle | undefined => match.handle as ShellHandle | undefined;

/** The deepest matched route's description key, or `undefined` for none. */
export const descriptionKeyOf = (matches: readonly UIMatch[]): string | undefined =>
  matches.reduce<string | undefined>((key, match) => handleOf(match)?.description ?? key, undefined);

/** Whether any matched route asks for the collapsed sidebar. */
export const asksCollapsedSidebar = (matches: readonly UIMatch[]): boolean =>
  matches.some((match) => handleOf(match)?.sidebar === "collapsed");

/** Whether any matched route asks for the expanded sidebar. */
export const asksExpandedSidebar = (matches: readonly UIMatch[]): boolean =>
  matches.some((match) => handleOf(match)?.sidebar === "expanded");

/** The deepest matched route's sidebar scope, or `undefined` for the whole tree. */
export const sidebarScopeOf = (matches: readonly UIMatch[]): ShellHandle["sidebarScope"] =>
  matches.reduce<ShellHandle["sidebarScope"]>((scope, match) => handleOf(match)?.sidebarScope ?? scope, undefined);

/** The deepest matched route's title key, or `undefined` for a route that names none. */
export const titleKeyOf = (matches: readonly UIMatch[]): string | undefined =>
  matches.reduce<string | undefined>((key, match) => handleOf(match)?.title ?? key, undefined);

/**
 * Which screen the reader is on, for the focus: the route's title key — so a
 * query string or a Settings tab stays on the screen — else its path.
 */
export const screenIdOf = (matches: readonly UIMatch[]): string =>
  titleKeyOf(matches) ?? matches[matches.length - 1]?.pathname ?? "";

/**
 * **The page title**: the most specific first, the app last — "Sample one —
 * Item — xstate-online-editor". `heading` is the same without the app's
 * name: the page's `h1` and its `main` landmark's name.
 */
export const pageTitleOf = (
  screen: string | undefined,
  detail: string | undefined,
  app: string,
): { title: string; heading: string } => {
  const parts = [detail, screen].filter((part): part is string => part !== undefined && part !== "");
  const heading = parts.length === 0 ? app : parts.join(" — ");
  return { heading, title: parts.length === 0 ? app : `${heading} — ${app}` };
};
