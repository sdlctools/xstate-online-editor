import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";

import { useSnackbar } from "../../../design-system/components/feedback";
import { asAppLanguage } from "../../../i18n";
import { localizedText } from "../../../lib/localizedText";
import { LOCAL_FOLDER_COMMAND, localFolderSnapshot, localStore, subscribeLocalFolder } from "../projects/localFolder";
import { myProjects, projectStore, subscribeMyProjects } from "../projects/myProjects";
import { cloneTitle, ENTRY_FILE, filesDiffer, normalFolder, orderedPaths, parentFolder, withFile, without, withRenamed, type ProjectFiles } from "../projects/projectFiles";
import { projectRoute, type ProjectKind } from "../projects/projectNav";
import type { ProjectsStore, StoredProject } from "../projects/projectStore";
import { DEFAULT_PROJECT_ID, LEGACY_EXAMPLE_IDS, shippedProjectById } from "../projects/shipped";

/** A clone's edits are written this long after the last keystroke; a file added, renamed or deleted at once. */
export const AUTOSAVE_DELAY_MS = 500;

/** Where the reader's projects are kept: My projects (the browser), or the Local folder (on disk, `yarn local`). */
export type ProjectPlace = Exclude<ProjectKind, "example">;

/** The store of a place: the Local folder's is `null` while it loads, and when it is off. */
const storeOf = (place: ProjectPlace): ProjectsStore | null => (place === "mine" ? projectStore() : localStore());

/** The kind the address names: `/projects/…` the browser's, `/local/…` the Local folder's, anything else an example. */
const kindOf = (pathname: string): ProjectKind => (pathname.startsWith("/projects/") ? "mine" : pathname.startsWith("/local/") ? "local" : "example");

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
 * A Local folder address's project and file: its id is a path (`team/drafts/starter`), so the address
 * (`/local/team/drafts/starter/main.ts`) is told apart by the projects the folder has — the one whose path it starts
 * with (never a project in a project: at most one). None known (the list not in yet, or no such project): its first
 * part, as for any other kind.
 */
export function localAddress(projects: readonly { id: string }[], first: string, rest: string | undefined): { id: string; file: string | undefined } {
  const whole = rest === undefined ? first : `${first}/${rest}`;
  const found = projects.find((project) => whole === project.id || whole.startsWith(`${project.id}/`));
  if (found === undefined) return { id: first, file: rest };
  const file = whole.slice(found.id.length + 1);
  return { id: found.id, file: file === "" ? undefined : file };
}

/**
 * **The project the address names, opened**: Runtime v2's part that knows projects, apart from running them.
 *
 * - **The address decides** (`routes.tsx`): `/` is the default example's entry (Runtime v2's), `/examples/<id>/<file>`
 *   a shipped example's file, `/projects/<id>/<file>` a clone's, `/local/<id>/<file>` a Local folder project's (under
 *   `yarn local`; with the Local folder off, it goes back to `/`); no file is the entry. An example's id from before
 *   projects (`/examples/runtime-v2-draft`) is replaced by its project's; an unknown id goes back to `/`, the query
 *   kept; a file the project hasn't goes to its entry.
 * - **The files**: an example's fetched once (`shipped.ts`), a clone's from its store (`myProjects.ts`, or the Local
 *   folder's, `localFolder.ts`: both a `ProjectsStore`), held here while it is open. A clone's edits are saved a
 *   moment after the last one ({@link AUTOSAVE_DELAY_MS}), and at once when it is left; `saving` says one is due (the
 *   page declares it unsaved work meanwhile).
 * - **A Local folder project changed on disk** (another editor, a coding assistant: its store's `diskRevision`) is
 *   reloaded, as a reset reloads: the machine at once, the editor's text replaced. The disk wins: typing not saved
 *   yet is dropped, and a notice says so. Its store's server gone (`unavailable`) is said, not taken for a project
 *   that isn't there.
 * - **The tabs**: the files opened in each project this visit, the entry always first.
 * - **The operations**: clone an example (as "<title> (yours)", "(yours 2)" …, into My projects or the Local folder,
 *   and open it), and on a clone add, rename and delete a file (never the entry), reset every file to the origin's
 *   (My projects only: a Local folder project has no origin recorded), rename, move to another folder and delete the
 *   project. A Local folder project's id is its path on disk, so a move changes its address (its tabs kept).
 */
export function useOpenProject() {
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { projectId, "*": splat } = useParams();
  const kind = kindOf(pathname);
  const projects = useSyncExternalStore(subscribeMyProjects, myProjects);
  const local = useSyncExternalStore(subscribeLocalFolder, localFolderSnapshot);
  const address = kind === "local" && projectId !== undefined ? localAddress(local?.projects ?? [], pathOf(projectId) ?? projectId, pathOf(splat)) : { id: projectId ?? DEFAULT_PROJECT_ID, file: pathOf(splat) };
  const id = address.id;
  const activeFile = address.file ?? ENTRY_FILE;
  const key = `${kind}:${id}`;
  const localProject = kind === "local" ? local?.projects.find((project) => project.id === id) : undefined;
  const stored: StoredProject | undefined = kind === "mine" ? projects.find((project) => project.id === id) : undefined;
  /** The reader's project open, wherever it is kept. */
  const own = stored ?? localProject;
  const shipped = kind === "example" ? shippedProjectById(id) : undefined;
  /** The Local folder's server isn't answering (or refused the list): said, not taken for a project not there. */
  const localUnreachable = local !== null && (local.connection === "down" || local.connection === "refused");
  /** Is the Local folder's list in (answered or not)? Until then its project can't be looked up. */
  const localSettled = local !== null && local.connection !== "loading";
  /** Is the Local folder on (`yarn local`), and has it the address's project (it may come, or go, while open)? */
  const localOn = local !== null;
  const localHas = localProject !== undefined;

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
  const pending = useRef<{ place: ProjectPlace; id: string; files: ProjectFiles; timer: ReturnType<typeof setTimeout> } | null>(null);
  const [saving, setSaving] = useState(false);
  // Refs and the store only: the same function from any render (a timer's, an effect's cleanup).
  const flush = () => {
    const due = pending.current;
    if (due === null) return;
    clearTimeout(due.timer);
    pending.current = null;
    setSaving(false);
    void storeOf(due.place)?.update(due.id, { files: due.files });
  };
  const saveLater = (place: ProjectPlace, projectId: string, files: ProjectFiles) => {
    if (pending.current !== null) clearTimeout(pending.current.timer);
    pending.current = { place, id: projectId, files, timer: setTimeout(() => flush(), AUTOSAVE_DELAY_MS) };
    setSaving(true);
  };
  const saveNow = (place: ProjectPlace, projectId: string, files: ProjectFiles) => {
    if (pending.current !== null) clearTimeout(pending.current.timer);
    pending.current = null;
    setSaving(false);
    void storeOf(place)?.update(projectId, { files });
  };
  /** A save due dropped, unsaved (the disk's version won): was there one? */
  const dropPending = () => {
    const due = pending.current;
    if (due === null) return false;
    clearTimeout(due.timer);
    pending.current = null;
    setSaving(false);
    return true;
  };
  // Leaving the page, or the project, writes what is due.
  useEffect(() => () => flush(), [key]);

  /**
   * A Local folder project on its way to another folder: until the address follows, the project at the old one is gone
   * from the list, and that is no reason to go home.
   */
  const moving = useRef<{ to: string | null } | null>(null);
  // The address is there: the move is over.
  useEffect(() => {
    if (moving.current !== null && moving.current.to === id) moving.current = null;
  }, [id]);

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
          // Another address since (Back, Forward, another project): its own load wins.
          if (!live) return;
          shippedFiles.set(id, files);
          setOpen((prev) => ({ kind, id, files, readOnly: true, revision: (prev?.revision ?? 0) + 1, immediate: true }));
        });
      }
    } else if (kind === "mine") {
      const store = projectStore();
      void store.ready.then(() => {
        if (!live) return;
        const project = store.get(id);
        if (project === undefined) goFromEffect("/");
        else setOpen((prev) => ({ kind, id, files: project.files, readOnly: false, revision: (prev?.revision ?? 0) + 1, immediate: true }));
      });
    } else if (!localOn) {
      // The Local folder is off (plain `yarn dev`, a build): there is nothing at its addresses.
      goFromEffect("/");
    } else if (localSettled && !localUnreachable) {
      // Its list is in: the project, or home when the folder hasn't it. While its server doesn't answer, the page
      // says so and stays (`unavailable`).
      const store = localStore();
      void store?.ready.then(() => {
        if (!live) return;
        const project = store.get(id);
        if (project === undefined) {
          if (moving.current === null) goFromEffect("/");
        }
        else setOpen((prev) => (prev?.kind === kind && prev.id === id ? prev : { kind, id, files: project.files, readOnly: false, revision: (prev?.revision ?? 0) + 1, immediate: true }));
      });
    }
    return () => {
      live = false;
    };
  }, [kind, id, localOn, localSettled, localUnreachable, localHas]);

  // ─── A Local folder project changed on disk ────────────────────────────────────────────────────────────────────
  // Its store took a change someone else made there (`diskRevision`): the files reloaded as a reset reloads them —
  // the machine at once, the editor's text replaced. The disk wins over typing not saved yet, and a notice says so.
  const seenDisk = useRef<{ key: string; revision: number } | null>(null);
  const diskRevision = localProject?.diskRevision;
  const onDiskChange = useEffectEvent((files: ProjectFiles) => {
    if (current === null || current.kind !== "local") return;
    const dropped = pending.current?.place === "local" && pending.current.id === current.id && dropPending();
    setOpen((prev) => (prev !== null && prev.kind === "local" && prev.id === current.id ? { ...prev, files, revision: prev.revision + 1, immediate: true } : prev));
    if (dropped) show({ message: t("machines.projects.local.diskWon"), severity: "warning" });
  });
  useEffect(() => {
    if (diskRevision === undefined || localProject === undefined) return;
    const seen = seenDisk.current;
    seenDisk.current = { key, revision: diskRevision };
    if (seen !== null && seen.key === key && seen.revision !== diskRevision) onDiskChange(localProject.files);
  }, [key, diskRevision, localProject]);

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
  /** Where the project open is kept, when it is the reader's. */
  const place: ProjectPlace | null = kind === "example" ? null : kind;
  /** The clone's files changed: held, and saved now or a moment later. */
  const change = (files: Record<string, string>, immediate: boolean) => {
    if (current === null || current.readOnly || place === null) return;
    setOpen({ ...current, files, revision: current.revision + 1, immediate });
    if (immediate) saveNow(place, current.id, files);
    else saveLater(place, current.id, files);
  };

  /**
   * The reader's edit of a file: the one on screen, or another (a rename in the editor edits every file that uses the
   * name, at once). Built on the files as last changed — a save due holds the edits made since this render — so
   * several in a row each keep the others.
   */
  const edit = (path: string, text: string) => {
    if (current === null || current.readOnly || place === null) return;
    const base = pending.current?.place === place && pending.current.id === current.id ? pending.current.files : current.files;
    if (!Object.hasOwn(base, path) || base[path] === text) return;
    const files = { ...base, [path]: text };
    setOpen((prev) => (prev !== null && prev.kind === current.kind && prev.id === current.id ? { ...prev, files, revision: prev.revision + 1, immediate: false } : prev));
    saveLater(place, current.id, files);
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
  // Reset changes: My projects' alone (a Local folder project has no origin recorded; its history is the folder's).
  const reset = () => {
    if (stored === undefined) return;
    change({ ...stored.origin.files }, true);
  };
  const renameProject = (title: string) => {
    if (own !== undefined && place !== null) void storeOf(place)?.update(own.id, { title });
  };
  /**
   * The project into `folder` (`team/drafts`; `""` the top). A Local folder project's folder moves on disk and its id
   * with it: the page follows to its new address, the file and the tabs kept. When the server refuses or doesn't
   * answer, a notice says so and the project stays.
   */
  const moveProject = async (folder: string) => {
    if (own === undefined || place === null) return;
    const store = storeOf(place);
    if (store === null) return;
    // The edits due are written where the project is now, before it goes.
    flush();
    moving.current = place === "local" ? { to: null } : null;
    const from = own.id;
    const to = await store.move(from, normalFolder(folder));
    if (to === null) {
      moving.current = null;
      const problem = localFolderSnapshot()?.connection === "down" ? undefined : localFolderSnapshot()?.problem;
      show({
        message: problem === undefined ? t("machines.projects.local.down", { command: LOCAL_FOLDER_COMMAND }) : t("machines.projects.local.notMoved", { problem }),
        severity: "error",
      });
      return;
    }
    if (to !== from) {
      // The project open, its files and its tabs, under its new id: nothing to load again.
      setOpen((prev) => (prev !== null && prev.kind === kind && prev.id === from ? { ...prev, id: to } : prev));
      setTabs((prev) => ({ ...prev, [`${kind}:${to}`]: prev[`${kind}:${from}`] ?? [] }));
      if (moving.current !== null) moving.current.to = to;
      go(projectRoute(kind, to, activeFile), true);
    } else moving.current = null;
  };

  const deleteProject = () => {
    if (own === undefined || place === null) return;
    pending.current = null;
    setSaving(false);
    const origin = stored?.origin.exampleId ?? null;
    void storeOf(place)?.remove(own.id);
    go(origin !== null && shippedProjectById(origin) !== undefined ? projectRoute("example", origin) : "/", true);
  };

  /**
   * The example open, cloned as "<title> (yours)" (then "(yours 2)" …) into `to` — My projects, or the Local folder
   * (a folder named after the example) — and opened at the same file. When the Local folder's server refuses or
   * doesn't answer, a notice says so and the example stays open.
   */
  const clone = async (to: ProjectPlace = "mine") => {
    if (current === null || shipped === undefined) return;
    const store = storeOf(to);
    if (store === null) return;
    const base = localizedText(shipped.title, asAppLanguage(i18n.language));
    const title = cloneTitle(
      store.list().map((project) => project.title),
      (n) => (n === 1 ? t("machines.projects.cloneTitle", { title: base }) : t("machines.projects.cloneTitleN", { title: base, n })),
    );
    const made = await store.create({ title, files: current.files, origin: { exampleId: shipped.id, files: current.files } });
    if (made !== null) go(projectRoute(to, made.id, activeFile));
    else {
      const problem = localFolderSnapshot()?.connection === "down" ? undefined : localFolderSnapshot()?.problem;
      show({
        message: problem === undefined ? t("machines.projects.local.down", { command: LOCAL_FOLDER_COMMAND }) : t("machines.projects.local.notCloned", { problem }),
        severity: "error",
      });
    }
  };

  /** What went wrong with the Local folder, for the page to say: its server gone, or a write it refused. */
  const localTrouble: { kind: "down" } | { kind: "refused"; message: string } | null =
    kind !== "local" || local === null
      ? null
      : local.connection === "down"
        ? { kind: "down" }
        : local.problem !== undefined
          ? { kind: "refused", message: local.problem }
          : null;

  return {
    kind,
    id,
    /** The project open, once its files are in (`null` while they load). */
    project: current,
    /** Its title in the reader's words: an example's from its `project.json`, a clone's as written. */
    title: own?.title ?? (shipped === undefined ? undefined : localizedText(shipped.title, asAppLanguage(i18n.language))),
    /** A shipped example's group, the folder it sits in under Examples (`EXAMPLE_GROUPS`); none for a clone. */
    group: shipped?.group,
    /** The reader's project's folder (`team/drafts`; `""` the top): My projects' as kept, the Local folder's on disk. */
    folder: stored !== undefined ? normalFolder(stored.folder) : localProject !== undefined ? parentFolder(localProject.id) : "",
    /** Reset changes is offered: a clone in My projects, which keeps what it was made from. */
    canReset: stored !== undefined,
    /** A clone's files differ from its origin's: Reset changes has something to undo. */
    changed: current !== null && stored !== undefined && filesDiffer(current.files, stored.origin.files),
    /** Where Clone may put the example: My projects, and the Local folder under `yarn local`. */
    cloneTargets: (local === null ? ["mine"] : ["mine", "local"]) as readonly ProjectPlace[],
    /** The Local folder's path on disk, once its server has said it. */
    localDir: local?.dir,
    /** A Local folder project can't be opened: its server isn't answering, or refused the list. */
    unavailable: kind === "local" && current === null && localUnreachable ? (local?.connection === "down" ? ("down" as const) : ("refused" as const)) : null,
    /** The Local folder's trouble with the project open (its server gone, a write refused); `null` elsewhere. */
    localTrouble,
    /** Read the Local folder again (Retry). */
    retryLocal: () => void localStore()?.refresh(),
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
    moveProject,
    deleteProject,
    clone,
  };
}

export type OpenProjectApi = ReturnType<typeof useOpenProject>;
