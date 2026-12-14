import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";

import { useSnackbar } from "../../../design-system/components/feedback";
import { asAppLanguage } from "../../../i18n";
import { localizedText } from "../../../lib/localizedText";
import { LOCAL_FOLDER_COMMAND, localFolderSnapshot, localStore, subscribeLocalFolder } from "../projects/localFolder";
import { myProjectsSnapshot, subscribeMyProjects } from "../projects/myProjects";
import { spaceOf, type ProjectPlace } from "../projects/places";
import { cloneTitle, ENTRY_FILE, filesDiffer, orderedPaths, projectFolders, renamedIn, withFile, without, withFolderRenamed, withoutFolder, withRenamed, type ProjectFiles } from "../projects/projectFiles";
import { originOf, titleOf, withTitle } from "../projects/projectMeta";
import { projectRoute, type ProjectKind } from "../projects/projectNav";
import { addressOf, isWithin, parentPath } from "../projects/projectPaths";
import type { SpaceOutcome, SpaceProject, SpaceSnapshot } from "../projects/projectSpace";
import { DEFAULT_PROJECT_ID, LEGACY_EXAMPLE_IDS, SHIPPED_PROJECTS, shippedProjectById } from "../projects/shipped";
import { cloneExample, copyProject, moveProjectTo } from "../projects/transfer";

/** A clone's edits are written this long after the last keystroke; a file added, renamed or deleted at once. */
export const AUTOSAVE_DELAY_MS = 500;

export type { ProjectPlace };

/** Is `pathname` at `/<segment>` or under it? */
const under = (pathname: string, segment: string) => pathname === `/${segment}` || pathname.startsWith(`/${segment}/`);

/** The kind the address names: `/projects…` the browser's, `/local…` the Local folder's, anything else an example. */
export const kindOf = (pathname: string): ProjectKind => (under(pathname, "projects") ? "mine" : under(pathname, "local") ? "local" : "example");

/**
 * The project open on the page: which one (its kind and path), its files, and why they last changed — `immediate`
 * for a project opened or a file added, renamed, deleted or reset (the machine reloads at once), not for a keystroke
 * (it waits).
 */
export type OpenProject = {
  kind: ProjectKind;
  id: string;
  files: Readonly<Record<string, string>>;
  /** Its own folders, all of them (its files' and its empty ones, `projectFiles.ts`' `projectFolders`), in path order. */
  folders: readonly string[];
  /** A shipped example: read only, cloned to be edited. */
  readOnly: boolean;
  revision: number;
  immediate: boolean;
};

/** The shipped examples' files once fetched, for the page's life: going back to one is instant. */
const shippedFiles = new Map<string, ProjectFiles>();
const loadShipped = async (id: string): Promise<ProjectFiles | undefined> => {
  const cached = shippedFiles.get(id);
  if (cached !== undefined) return cached;
  const files = await shippedProjectById(id)?.load();
  if (files !== undefined) shippedFiles.set(id, files);
  return files;
};

/** The address's path after its place (`team/starter/lib/utils.ts`), decoded. */
export const pathOf = (splat: string | undefined) => {
  if (splat === undefined || splat === "") return "";
  try {
    return splat.split("/").map(decodeURIComponent).join("/");
  } catch {
    return splat;
  }
};

/**
 * **The project the address names, opened**: Runtime v2's part that knows projects, apart from running them.
 *
 * - **The address decides** (`routes.tsx`): `/` is the default example's entry (Runtime v2's); `/examples/<path>`,
 *   `/projects/<path>` and `/local/<path>` (under `yarn local`; with the Local folder off, it goes back to `/`) name a
 *   project of a place and a file of it — the project the address starts with among the place's
 *   (`projectPaths.ts`' `addressOf`; never a project in a project), the rest its file, none its entry. An example's
 *   id from before (`/examples/starter`, `/examples/runtime-v2-draft`) is replaced by its path, a clone's from before
 *   paths (`/projects/k3x9a1b2`) by its; a project moved since the page opened it (a folder renamed in the sidebar) is
 *   followed; anything else goes back to `/`, the query kept; a file the project hasn't goes to its entry.
 * - **The files**: an example's fetched once (`shipped.ts`), a reader's project's from its place
 *   (`projectSpace.ts`), held here while it is open. Edits are saved a moment after the last one
 *   ({@link AUTOSAVE_DELAY_MS}), and at once when it is left; `saving` says one is due (the page declares it unsaved
 *   work meanwhile).
 * - **A Local folder project changed on disk** (another editor, a coding assistant: its store's `diskRevision`) is
 *   reloaded, as a reset reloads: the machine at once, the editor's text replaced. The disk wins: typing not saved
 *   yet is dropped, and a notice says so. Its store's server gone (`unavailable`) is said, not taken for a project
 *   that isn't there.
 * - **The tabs**: the files opened in each project this visit, the entry always first.
 * - **The operations**: clone an example (as "<title> (yours)", "(yours 2)" …, into a place and a folder, and open
 *   it); on a reader's project add, rename and delete a file (never the entry), add a folder (kept empty, as on disk),
 *   rename one and delete one with all it holds (a file's folder stays when the file goes), reset every file to the example it
 *   came from (`project.json`'s `origin`), rename it, move it to another folder, copy or move it to another place, and
 *   delete it. A move changes its path, and so its address: the page follows, its file and tabs kept.
 */
export function useOpenProject() {
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { "*": splat } = useParams();
  const kind = kindOf(pathname);
  const mine = useSyncExternalStore(subscribeMyProjects, myProjectsSnapshot);
  const local = useSyncExternalStore(subscribeLocalFolder, localFolderSnapshot);
  /** Where the project open is kept, when it is the reader's. */
  const place: ProjectPlace | null = kind === "example" ? null : kind;
  /** Its place as it is now (`null`: an example, or the Local folder off). */
  const snapshot: SpaceSnapshot | null = kind === "mine" ? mine : kind === "local" ? local : null;
  /** The address after its place: the project's path and the file's. */
  const rest = pathname === "/" ? DEFAULT_PROJECT_ID : pathOf(splat);
  const address = addressOf(kind === "example" ? SHIPPED_PROJECTS.map((project) => project.id) : (snapshot?.projects ?? []).map((project) => project.path), rest);
  const id = address?.project ?? rest;
  const activeFile = address?.file ?? ENTRY_FILE;
  const key = `${kind}:${id}`;
  /** The reader's project open, wherever it is kept. */
  const own: SpaceProject | undefined = snapshot?.projects.find((project) => project.path === id);
  const shipped = kind === "example" ? shippedProjectById(id) : undefined;
  /** Its place's tree is in (answered or not)? Until then its project can't be looked up. */
  const settled = snapshot !== null && snapshot.connection !== "loading";
  /** Its place isn't answering (or refused the tree): said, not taken for a project not there. */
  const unreachable = snapshot !== null && (snapshot.connection === "down" || snapshot.connection === "refused");
  const ownThere = own !== undefined;
  const placeOn = kind === "example" || snapshot !== null;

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

  // ─── Saving a reader's project ─────────────────────────────────────────────────────────────────────────────────
  const pending = useRef<{ place: ProjectPlace; id: string; files: ProjectFiles; timer: ReturnType<typeof setTimeout> } | null>(null);
  const [saving, setSaving] = useState(false);
  // Refs and the store only: the same function from any render (a timer's, an effect's cleanup).
  const flush = () => {
    const due = pending.current;
    if (due === null) return;
    clearTimeout(due.timer);
    pending.current = null;
    setSaving(false);
    void spaceOf(due.place)?.update(due.id, { files: due.files });
  };
  const saveLater = (at: ProjectPlace, projectId: string, files: ProjectFiles) => {
    if (pending.current !== null) clearTimeout(pending.current.timer);
    pending.current = { place: at, id: projectId, files, timer: setTimeout(() => flush(), AUTOSAVE_DELAY_MS) };
    setSaving(true);
  };
  const saveNow = (at: ProjectPlace, projectId: string, files: ProjectFiles, folders?: readonly string[]) => {
    if (pending.current !== null) clearTimeout(pending.current.timer);
    pending.current = null;
    setSaving(false);
    void spaceOf(at)?.update(projectId, { files, ...(folders !== undefined ? { folders } : {}) });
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

  // ─── The tabs ──────────────────────────────────────────────────────────────────────────────────────────────────
  const [tabs, setTabs] = useState<Readonly<Record<string, readonly string[]>>>({});

  /** The project open went from `from` to `to` (moved): it, its tabs and the address follow, `file` kept. */
  const follow = (from: string, to: string, file: string | undefined) => {
    setOpen((prev) => (prev !== null && prev.kind === kind && prev.id === from ? { ...prev, id: to } : prev));
    setTabs((prev) => ({ ...prev, [`${kind}:${to}`]: prev[`${kind}:${from}`] ?? [] }));
    go(projectRoute(kind, to, file), true);
  };
  // ─── Opening the address's project ─────────────────────────────────────────────────────────────────────────────
  /** Does the address name one of its place's projects? */
  const resolved = address !== undefined;
  /*
    A reader's project, opened from its place during render — the state adjusted against what it now has, as React
    would have it, rather than in an effect: no frame without it, and no callback for an address the page has left to
    put an old project back. Two cases: the project open moved (a folder renamed or moved in the sidebar, the project
    moved by the page), so it, its files and its tabs take the new path while the address follows (the effect below);
    and the address's project, not open yet.
  */
  const placeReady = place !== null && settled && !unreachable;
  const movedTo = placeReady && own === undefined && open !== null && open.kind === kind && isWithin(rest, open.id) ? spaceOf(place)?.movedPath(open.id) : undefined;
  if (open !== null && movedTo !== undefined && movedTo !== open.id) {
    setOpen({ ...open, id: movedTo });
    setTabs({ ...tabs, [`${kind}:${movedTo}`]: tabs[`${kind}:${open.id}`] ?? [] });
  }
  if (placeReady && own !== undefined && (open === null || open.kind !== kind || open.id !== id)) {
    setOpen({ kind, id, files: own.files, folders: projectFolders(Object.keys(own.files), own.folders), readOnly: false, revision: (open?.revision ?? 0) + 1, immediate: true });
  }

  useEffect(() => {
    let live = true;
    if (kind === "example") {
      if (!resolved) {
        // An id from before (`starter`, `runtime-v2-draft`): its path now, the file the address named kept.
        const [first, ...more] = rest.split("/");
        const renamed = LEGACY_EXAMPLE_IDS[first];
        goFromEffect(renamed !== undefined ? projectRoute("example", renamed, more.length > 0 ? more.join("/") : undefined) : "/");
      } else {
        // Fetched once for the page's life; going back to an example is a microtask away.
        void loadShipped(id).then((files) => {
          // Another address since (Back, Forward, another project): its own load wins.
          if (!live || files === undefined) return;
          setOpen((prev) => ({ kind, id, files, folders: projectFolders(Object.keys(files)), readOnly: true, revision: (prev?.revision ?? 0) + 1, immediate: true }));
        });
      }
    } else if (!placeOn) {
      // The Local folder is off (plain `yarn dev`, a build): there is nothing at its addresses.
      goFromEffect("/");
    } else if (settled && !unreachable && !ownThere) {
      // Its tree is in, and hasn't the address's project (one it has is opened during render, below). While its
      // server doesn't answer, the page says so and stays (`unavailable`).
      const space = spaceOf(kind);
      if (space === null) return;
      // Moved since the page opened it (by the page, or a folder renamed or moved in the sidebar): followed there.
      const moved = space.movedPath(rest);
      if (moved !== rest) {
        goFromEffect(projectRoute(kind, moved));
        return;
      }
      // A clone's address from before paths (`/projects/k3x9a1b2/main.ts`): its path now.
      const [first, ...more] = rest.split("/");
      const alias = space.aliasOf(first);
      goFromEffect(alias !== undefined ? projectRoute(kind, alias, more.length > 0 ? more.join("/") : undefined) : "/");
    }
    return () => {
      live = false;
    };
  }, [kind, id, rest, resolved, placeOn, settled, unreachable, ownThere]);

  // ─── A Local folder project changed on disk ────────────────────────────────────────────────────────────────────
  // Its store took a change someone else made there (`diskRevision`): the files reloaded as a reset reloads them —
  // the machine at once, the editor's text replaced. The disk wins over typing not saved yet, and a notice says so.
  const seenDisk = useRef<{ key: string; revision: number } | null>(null);
  const diskRevision = own?.diskRevision;
  const onDiskChange = useEffectEvent((files: ProjectFiles, kept: readonly string[]) => {
    if (current === null || current.readOnly) return;
    const dropped = pending.current?.place === current.kind && pending.current.id === current.id && dropPending();
    const folders = projectFolders(Object.keys(files), kept);
    setOpen((prev) => (prev !== null && prev.kind === current.kind && prev.id === current.id ? { ...prev, files, folders, revision: prev.revision + 1, immediate: true } : prev));
    if (dropped) show({ message: t("machines.projects.local.diskWon"), severity: "warning" });
  });
  useEffect(() => {
    if (diskRevision === undefined || own === undefined) return;
    const seen = seenDisk.current;
    seenDisk.current = { key, revision: diskRevision };
    if (seen !== null && seen.key === key && seen.revision !== diskRevision) onDiskChange(own.files, own.folders);
  }, [key, diskRevision, own]);

  // A file the project hasn't (mistyped, or gone in a reset): its entry instead.
  useEffect(() => {
    if (heading !== null) return;
    if (current !== null && !Object.hasOwn(current.files, activeFile)) goFromEffect(projectRoute(kind, id));
  }, [current, activeFile, kind, id, heading]);

  // ─── The example a project came from (Reset changes) ───────────────────────────────────────────────────────────
  const origin = own === undefined ? undefined : originOf(own.meta);
  const originExample = origin === undefined ? undefined : shippedProjectById(origin);
  const [originFiles, setOriginFiles] = useState<{ origin: string; files: ProjectFiles } | null>(null);
  useEffect(() => {
    if (originExample === undefined) return;
    let live = true;
    void loadShipped(originExample.id).then((files) => {
      if (live && files !== undefined) setOriginFiles({ origin: originExample.id, files });
    });
    return () => {
      live = false;
    };
  }, [originExample]);
  const originNow = originFiles !== null && originFiles.origin === origin ? originFiles.files : undefined;

  // ─── The tabs, opened ──────────────────────────────────────────────────────────────────────────────────────────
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

  // ─── Editing a reader's project ────────────────────────────────────────────────────────────────────────────────
  /**
   * The project's files changed (and its folders: by default those it had, with any a new file is in — a folder
   * emptied stays, as on disk): held, and saved now or a moment later.
   */
  const change = (files: Record<string, string>, immediate: boolean, folders: readonly string[] = projectFolders(Object.keys(files), current?.folders ?? [])) => {
    if (current === null || current.readOnly || place === null) return;
    setOpen({ ...current, files, folders, revision: current.revision + 1, immediate });
    if (immediate) saveNow(place, current.id, files, folders);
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
  /** A folder in the project (`lib/guards`: the ones on the way too), empty until a file goes in. */
  const addFolder = (path: string) => {
    if (current === null) return;
    change({ ...current.files }, true, projectFolders([], [...current.folders, path]));
  };
  /**
   * A folder of the project renamed (`lib/guards` → `lib/checks`), every file and folder in it going with it; their
   * tabs follow, and the address if the file on screen is one of them.
   */
  const renameFolder = (from: string, to: string) => {
    if (current === null || from === to) return;
    const moved = (path: string) => renamedIn(path, from, to);
    change(withFolderRenamed(current.files, from, to), true, projectFolders([], current.folders.map(moved)));
    setOpened((paths) => paths.map(moved));
    if (moved(activeFile) !== activeFile) {
      setHeading(moved(activeFile));
      go(projectRoute(kind, id, moved(activeFile)), true);
    }
  };
  /** A folder of the project deleted, with every file and folder in it; their tabs closed, the entry on screen if one was. */
  const deleteFolder = (path: string) => {
    if (current === null) return;
    const inside = (candidate: string) => candidate.startsWith(`${path}/`);
    change(withoutFolder(current.files, path), true, current.folders.filter((folder) => folder !== path && !inside(folder)));
    setOpened((paths) => paths.filter((candidate) => !inside(candidate)));
    if (inside(activeFile)) {
      setHeading(ENTRY_FILE);
      go(projectRoute(kind, id, ENTRY_FILE), true);
    }
  };
  /** Every file back as the example it came from has it now, and its folders: the example's. */
  const reset = () => {
    if (originNow !== undefined) change({ ...originNow }, true, projectFolders(Object.keys(originNow)));
  };
  const renameProject = (title: string) => {
    if (own !== undefined && place !== null) void spaceOf(place)?.update(own.path, { meta: withTitle(own.meta, title) });
  };

  /** What a place answered, said when it wasn't done: its server gone, its refusal, or a name taken there. */
  const report = (outcome: SpaceOutcome, refusedKey: string) => {
    if (outcome.kind === "done") return;
    const message =
      outcome.reason === "down"
        ? t("machines.projects.local.down", { command: LOCAL_FOLDER_COMMAND })
        : outcome.reason === "refused"
          ? t(refusedKey, { problem: outcome.message ?? "" })
          : t(`machines.projects.folder.${outcome.reason}`, { name: id });
    show({ message, severity: "error" });
  };

  /** The project into `folder` of its place (`""`: the top): its path changes, the page follows. */
  const moveProject = async (folder: string) => {
    if (own === undefined || place === null) return;
    const space = spaceOf(place);
    if (space === null) return;
    // The edits due are written where the project is now, before it goes.
    flush();
    const outcome = await space.moveProject(own.path, folder);
    if (outcome.kind === "done" && outcome.path !== own.path) follow(own.path, outcome.path, activeFile);
    else report(outcome, "machines.projects.local.notMoved");
  };

  /** The project copied (or moved) into `folder` of `to`, and opened there at the same file. */
  const transfer = async (to: ProjectPlace, folder: string, moving: boolean) => {
    if (current === null || own === undefined || place === null) return;
    const [from, target] = [spaceOf(place), spaceOf(to)];
    if (from === null || target === null) return;
    flush();
    const outcome = moving ? await moveProjectTo(from, own.path, target, folder) : await copyProject({ path: own.path, meta: own.meta, files: current.files }, target, folder);
    if (outcome.kind === "done") go(projectRoute(to, outcome.path, activeFile), moving);
    else report(outcome, "machines.projects.local.notCopied");
  };
  const copyTo = (to: ProjectPlace, folder: string) => transfer(to, folder, false);
  const moveTo = (to: ProjectPlace, folder: string) => transfer(to, folder, true);

  const deleteProject = () => {
    if (own === undefined || place === null) return;
    pending.current = null;
    setSaving(false);
    void spaceOf(place)?.remove(own.path);
    go(originExample !== undefined ? projectRoute("example", originExample.id) : "/", true);
  };

  /**
   * The example open, cloned as "<title> (yours)" (then "(yours 2)" …) into `folder` of `to` — named after the
   * example (`starter`, `starter-2` …) — and opened at the same file. When the place refuses or doesn't answer, a
   * notice says so and the example stays open.
   */
  const clone = async (to: ProjectPlace = "mine", folder = "") => {
    if (current === null || shipped === undefined) return;
    const space = spaceOf(to);
    if (space === null) return;
    const base = localizedText(shipped.title, asAppLanguage(i18n.language));
    const language = asAppLanguage(i18n.language);
    const title = cloneTitle(
      space.list().map((project) => localizedText(titleOf(project.meta, project.path), language)),
      (n) => (n === 1 ? t("machines.projects.cloneTitle", { title: base }) : t("machines.projects.cloneTitleN", { title: base, n })),
    );
    const outcome = await cloneExample(shipped, current.files, space, folder, title);
    if (outcome.kind === "done") go(projectRoute(to, outcome.path, activeFile));
    else report(outcome, "machines.projects.local.notCloned");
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
    /** Its title in the reader's words: its `project.json`'s (an example's in both languages). */
    title: own !== undefined ? localizedText(titleOf(own.meta, own.path), asAppLanguage(i18n.language)) : shipped === undefined ? undefined : localizedText(shipped.title, asAppLanguage(i18n.language)),
    /** The folder it is in (`team/drafts`; `""` the top), as the sidebar and the header's trail show it. */
    folder: parentPath(id),
    /** Reset changes is offered: a reader's project that says the example it came from. */
    canReset: own !== undefined && originExample !== undefined,
    /** Its files differ from that example's: Reset changes has something to undo. */
    changed: current !== null && originNow !== undefined && filesDiffer(current.files, originNow),
    /** Where the reader's projects may go: My projects, and the Local folder under `yarn local`. */
    places: (local === null ? ["mine"] : ["mine", "local"]) as readonly ProjectPlace[],
    /** The Local folder's path on disk, once its server has said it. */
    localDir: local?.dir,
    /** A Local folder project can't be opened: its server isn't answering, or refused the tree. */
    unavailable: kind === "local" && current === null && unreachable ? (local?.connection === "down" ? ("down" as const) : ("refused" as const)) : null,
    /** The Local folder's trouble with the project open (its server gone, a write refused); `null` elsewhere. */
    localTrouble,
    /** Read the Local folder again (Retry). */
    retryLocal: () => void localStore()?.refresh(),
    files: current === null ? [] : orderedPaths(Object.keys(current.files)),
    /** The project's own folders, all of them (its files' and its empty ones). */
    folders: current?.folders ?? [],
    activeFile,
    openFiles,
    saving,
    openFile,
    closeFile,
    edit,
    addFile,
    renameFile,
    deleteFile,
    addFolder,
    renameFolder,
    deleteFolder,
    reset,
    renameProject,
    moveProject,
    copyTo,
    moveTo,
    deleteProject,
    clone,
  };
}

export type OpenProjectApi = ReturnType<typeof useOpenProject>;
