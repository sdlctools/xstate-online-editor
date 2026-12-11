import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";

import { asAppLanguage } from "../../../i18n";
import { localizedText } from "../../../lib/localizedText";
import { myProjects, projectStore, subscribeMyProjects } from "../projects/myProjects";
import { cloneTitle, ENTRY_FILE, filesDiffer, orderedPaths, withFile, without, withRenamed, type ProjectFiles } from "../projects/projectFiles";
import { projectRoute, type ProjectKind } from "../projects/projectNav";
import { DEFAULT_PROJECT_ID, LEGACY_EXAMPLE_IDS, shippedProjectById } from "../projects/shipped";

/** A clone's edits are written this long after the last keystroke; a file added, renamed or deleted at once. */
export const AUTOSAVE_DELAY_MS = 500;

/**
 * The project open on the page: which one, its files, and why they last changed — `immediate` for a project opened
 * or a file added, renamed, deleted or reset (the machine reloads at once), not for a keystroke (it waits).
 */
export type OpenProject = {
  kind: ProjectKind;
  id: string;
  files: Readonly<Record<string, string>>;
  /** A shipped example: read only, cloned to be edited. */
  readOnly: boolean;
  revision: number;
  immediate: boolean;
};

/** The shipped examples' files once fetched, for the page's life: going back to one is instant. */
const shippedFiles = new Map<string, ProjectFiles>();

/** The address's file path (`lib/utils.ts`), decoded; `undefined` for the project's own address. */
const pathOf = (splat: string | undefined) => {
  if (splat === undefined || splat === "") return undefined;
  try {
    return splat.split("/").map(decodeURIComponent).join("/");
  } catch {
    return splat;
  }
};

/**
 * **The project the address names, opened**: Runtime v2's part that knows projects, apart from running them.
 *
 * - **The address decides** (`routes.tsx`): `/` is the default example's entry (Runtime v2's), `/examples/<id>/<file>`
 *   a shipped example's file, `/projects/<id>/<file>` a clone's; no file is the entry. An example's id from before
 *   projects (`/examples/runtime-v2-draft`) is replaced by its project's; an unknown id goes back to `/`, the query
 *   kept; a file the project hasn't goes to its entry.
 * - **The files**: an example's fetched once (`shipped.ts`), a clone's from the store (`myProjects.ts`), held here
 *   while it is open. A clone's edits are saved a moment after the last one ({@link AUTOSAVE_DELAY_MS}), and at once
 *   when it is left; `saving` says one is due (the page declares it unsaved work meanwhile).
 * - **The tabs**: the files opened in each project this visit, the entry always first.
 * - **The operations**: clone an example (as "<title> (yours)", "(yours 2)" …, and open it), and on a clone add,
 *   rename and delete a file (never the entry), reset every file to the origin's, rename and delete the project.
 */
export function useOpenProject() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { projectId, "*": splat } = useParams();
  const kind: ProjectKind = pathname.startsWith("/projects/") ? "mine" : "example";
  const id = projectId ?? DEFAULT_PROJECT_ID;
  const activeFile = pathOf(splat) ?? ENTRY_FILE;
  const key = `${kind}:${id}`;
  const projects = useSyncExternalStore(subscribeMyProjects, myProjects);
  const stored = kind === "mine" ? projects.find((project) => project.id === id) : undefined;
  const shipped = kind === "example" ? shippedProjectById(id) : undefined;

  const [open, setOpen] = useState<OpenProject | null>(null);
  const current = open !== null && open.kind === kind && open.id === id ? open : null;

  /** Somewhere else on the page, the query kept. */
  const go = (to: string, replace = false) => navigate({ pathname: to, search }, { replace });
  /** The same, from an effect (the address of that moment). */
  const goFromEffect = useEffectEvent((to: string) => go(to, true));
  /**
   * The file an operation is moving the address to (a tab closed, a file renamed or deleted while open): until the
   * address is there, the tabs don't take the old file back and the check that the address's file exists stands
   * aside, so they never race the move. Cleared during render once the address arrives.
   */
  const [heading, setHeading] = useState<string | null>(null);
  if (heading !== null && heading === activeFile) setHeading(null);

  // ─── Saving a clone ────────────────────────────────────────────────────────────────────────────────────────────
  const pending = useRef<{ id: string; files: ProjectFiles; timer: ReturnType<typeof setTimeout> } | null>(null);
  const [saving, setSaving] = useState(false);
  // Refs and the store only: the same function from any render (a timer's, an effect's cleanup).
  const flush = () => {
    const due = pending.current;
    if (due === null) return;
    clearTimeout(due.timer);
    pending.current = null;
    setSaving(false);
    void projectStore().update(due.id, { files: due.files });
  };
  const saveLater = (projectId: string, files: ProjectFiles) => {
    if (pending.current !== null) clearTimeout(pending.current.timer);
    pending.current = { id: projectId, files, timer: setTimeout(() => flush(), AUTOSAVE_DELAY_MS) };
    setSaving(true);
  };
  const saveNow = (projectId: string, files: ProjectFiles) => {
    if (pending.current !== null) clearTimeout(pending.current.timer);
    pending.current = null;
    setSaving(false);
    void projectStore().update(projectId, { files });
  };
  // Leaving the page, or the project, writes what is due.
  useEffect(() => () => flush(), [key]);

  // ─── Opening the address's project ─────────────────────────────────────────────────────────────────────────────
  /** An example's old id: its project's address instead, the file the address named kept (read when it happens). */
  const toRenamed = useEffectEvent((renamed: string) => go(`${projectRoute("example", renamed)}${splat ? `/${splat}` : ""}`, true));
  useEffect(() => {
    let live = true;
    if (kind === "example") {
      const renamed = LEGACY_EXAMPLE_IDS[id];
      const example = shippedProjectById(id);
      if (renamed !== undefined) toRenamed(renamed);
      else if (example === undefined) goFromEffect("/");
      else {
        // Fetched once for the page's life; going back to an example is a microtask away.
        const cached = shippedFiles.get(id);
        void (cached !== undefined ? Promise.resolve(cached) : example.load()).then((files) => {
          // Another address since (Back, Forward, another project): its own load wins. Files gone: the page stays.
          if (!live || files === null) return;
          shippedFiles.set(id, files);
          setOpen((prev) => ({ kind, id, files, readOnly: true, revision: (prev?.revision ?? 0) + 1, immediate: true }));
        });
      }
    } else {
      const store = projectStore();
      void store.ready.then(() => {
        if (!live) return;
        const project = store.get(id);
        if (project === undefined) goFromEffect("/");
        else setOpen((prev) => ({ kind, id, files: project.files, readOnly: false, revision: (prev?.revision ?? 0) + 1, immediate: true }));
      });
    }
    return () => {
      live = false;
    };
  }, [kind, id]);

  // A file the project hasn't (mistyped, or gone in a reset): its entry instead.
  useEffect(() => {
    if (heading !== null) return;
    if (current !== null && !Object.hasOwn(current.files, activeFile)) goFromEffect(projectRoute(kind, id));
  }, [current, activeFile, kind, id, heading]);

  // ─── The tabs ──────────────────────────────────────────────────────────────────────────────────────────────────
  const [tabs, setTabs] = useState<Readonly<Record<string, readonly string[]>>>({});
  const opened = tabs[key] ?? [];
  // The address's file joins the tabs (during render, not in an effect: no frame without its tab) — unless the address
  // is on its way elsewhere (the tab was just closed).
  if (current !== null && Object.hasOwn(current.files, activeFile) && !opened.includes(activeFile) && heading === null) {
    setTabs({ ...tabs, [key]: [...opened, activeFile] });
  }
  const openFiles = current === null ? [] : [ENTRY_FILE, ...opened.filter((path) => path !== ENTRY_FILE)].filter((path) => Object.hasOwn(current.files, path));
  const setOpened = (next: (paths: readonly string[]) => readonly string[]) => setTabs((prev) => ({ ...prev, [key]: next(prev[key] ?? []) }));

  const openFile = (path: string) => go(projectRoute(kind, id, path));
  /** A tab closed (never the entry's); the one on screen hands over to its neighbour. */
  const closeFile = (path: string) => {
    if (path === ENTRY_FILE) return;
    const at = openFiles.indexOf(path);
    setOpened((paths) => paths.filter((candidate) => candidate !== path));
    if (path === activeFile) {
      const next = openFiles[at - 1] ?? ENTRY_FILE;
      setHeading(next);
      go(projectRoute(kind, id, next));
    }
  };

  // ─── Editing a clone ───────────────────────────────────────────────────────────────────────────────────────────
  /** The clone's files changed: held, and saved now or a moment later. */
  const change = (files: Record<string, string>, immediate: boolean) => {
    if (current === null || current.readOnly) return;
    setOpen({ ...current, files, revision: current.revision + 1, immediate });
    if (immediate) saveNow(current.id, files);
    else saveLater(current.id, files);
  };

  /**
   * The reader's edit of a file: the one on screen, or another (a rename in the editor edits every file that uses the
   * name, at once). Built on the files as last changed — a save due holds the edits made since this render — so
   * several in a row each keep the others.
   */
  const edit = (path: string, text: string) => {
    if (current === null || current.readOnly) return;
    const base = pending.current?.id === current.id ? pending.current.files : current.files;
    if (!Object.hasOwn(base, path) || base[path] === text) return;
    const files = { ...base, [path]: text };
    setOpen((prev) => (prev !== null && prev.kind === current.kind && prev.id === current.id ? { ...prev, files, revision: prev.revision + 1, immediate: false } : prev));
    saveLater(current.id, files);
  };
  const addFile = (path: string) => {
    if (current === null) return;
    change(withFile(current.files, path), true);
    openFile(path);
  };
  const renameFile = (from: string, to: string) => {
    if (current === null || from === ENTRY_FILE) return;
    change(withRenamed(current.files, from, to), true);
    setOpened((paths) => paths.map((path) => (path === from ? to : path)));
    if (from === activeFile) {
      setHeading(to);
      go(projectRoute(kind, id, to), true);
    }
  };
  const deleteFile = (path: string) => {
    if (current === null || path === ENTRY_FILE) return;
    change(without(current.files, path), true);
    setOpened((paths) => paths.filter((candidate) => candidate !== path));
    if (path === activeFile) {
      setHeading(ENTRY_FILE);
      go(projectRoute(kind, id, ENTRY_FILE), true);
    }
  };
  const reset = () => {
    if (stored === undefined) return;
    change({ ...stored.origin.files }, true);
  };
  const renameProject = (title: string) => {
    if (stored !== undefined) void projectStore().update(stored.id, { title });
  };
  const deleteProject = () => {
    if (stored === undefined) return;
    pending.current = null;
    setSaving(false);
    const origin = stored.origin.exampleId;
    void projectStore().remove(stored.id);
    go(origin !== null && shippedProjectById(origin) !== undefined ? projectRoute("example", origin) : "/", true);
  };

  /** The example open, cloned as "<title> (yours)" (then "(yours 2)" …) and opened at the same file. */
  const clone = async () => {
    if (current === null || shipped === undefined) return;
    const base = localizedText(shipped.title, asAppLanguage(i18n.language));
    const title = cloneTitle(
      projectStore()
        .list()
        .map((project) => project.title),
      (n) => (n === 1 ? t("machines.projects.cloneTitle", { title: base }) : t("machines.projects.cloneTitleN", { title: base, n })),
    );
    const made = await projectStore().create({ title, files: current.files, origin: { exampleId: shipped.id, files: current.files } });
    go(projectRoute("mine", made.id, activeFile));
  };

  return {
    kind,
    id,
    /** The project open, once its files are in (`null` while they load). */
    project: current,
    /** Its title in the reader's words: an example's from its `settle.json`, a clone's as written. */
    title: stored?.title ?? (shipped === undefined ? undefined : localizedText(shipped.title, asAppLanguage(i18n.language))),
    /** A shipped example's group, the folder it sits in under Examples (`EXAMPLE_GROUPS`); none for a clone. */
    group: shipped?.group,
    /** A clone's files differ from its origin's: Reset changes has something to undo. */
    changed: current !== null && stored !== undefined && filesDiffer(current.files, stored.origin.files),
    files: current === null ? [] : orderedPaths(Object.keys(current.files)),
    activeFile,
    openFiles,
    saving,
    openFile,
    closeFile,
    edit,
    addFile,
    renameFile,
    deleteFile,
    reset,
    renameProject,
    deleteProject,
    clone,
  };
}

export type OpenProjectApi = ReturnType<typeof useOpenProject>;
