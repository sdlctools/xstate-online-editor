/**
 * **Which files of every project define a machine, kept up to date** for the shell's sidebar (`projectNav.ts`: a
 * robot icon and a tooltip per such file). Each project's files are run by the detector (`machineExports.ts`) and
 * the answer is kept here, keyed by the project ({@link machineFilesKey}).
 *
 * - **Started by the first reader** (`subscribeMachineFiles`): the shipped examples are read once each (their files
 *   fetched, as opening one does) and the reader's projects — My projects, and the Local folder's under `yarn local`
 *   — as they are now.
 * - **A project's files change** (an edit saved, a file added, renamed or deleted, a reset, a change on disk): its
 *   answer is made again a moment later ({@link DETECT_DELAY_MS}, as the page reloads an edit), once per burst of
 *   changes. A project deleted is forgotten.
 * - **Until a project's answer is in**, it has none (`undefined`): its files show as plain files.
 *
 * The detector, the loader and sucrase are imported when first needed, so the sidebar's chunk doesn't carry them.
 */
import { localFolderSnapshot, subscribeLocalFolder } from "./localFolder";
import type { FileMachines } from "./machineExports";
import { myProjectsSnapshot, subscribeMyProjects } from "./myProjects";
import type { ProjectFiles, ProjectKind } from "./projectFiles";
import type { SpaceProject } from "./projectSpace";
import { SHIPPED_PROJECTS, type ShippedProject } from "./shipped";

/** A clone's changed files are run again this long after the last change (the page's own reload waits as long). */
export const DETECT_DELAY_MS = 400;

/** A project's key here: its kind and path (`example:runtime-v2/draft`, `mine:team/starter`, `local:starter`), as `projectNav.ts` names them. */
export const machineFilesKey = (kind: ProjectKind, id: string) => `${kind}:${id}`;

/** Every project's answer so far: its key → each file's machines. A new object after each change. */
export type MachineFilesSnapshot = Readonly<Record<string, FileMachines>>;

let snapshot: MachineFilesSnapshot = {};
const listeners = new Set<() => void>();
/** The shipped examples are read once for the page's life (they can't change); the reader's projects from the store in use. */
let shippedStarted = false;
let unsubscribeStores: (() => void) | null = null;
/** The files each project's answer was made from (or is being made from), and its pending run: by its key. */
const seen = new Map<string, ProjectFiles>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
/** Bumped by a reset: a run started before it doesn't write its answer after it. */
let generation = 0;

const emit = () => {
  for (const listener of listeners) listener();
};

const put = (key: string, files: FileMachines | undefined) => {
  if (files === undefined) {
    if (!Object.hasOwn(snapshot, key)) return;
    const { [key]: _gone, ...rest } = snapshot;
    snapshot = rest;
  } else snapshot = { ...snapshot, [key]: files };
  emit();
};

/** Run the detector over `files`, with the bare imports a project may use (the compile step's). */
async function detect(files: ProjectFiles): Promise<FileMachines> {
  const [{ detectMachines }, { PLAYGROUND_MODULES }] = await Promise.all([import("./machineExports"), import("../playground/compile")]);
  return detectMachines(files, PLAYGROUND_MODULES);
}

async function detectShipped(project: ShippedProject) {
  const files = await project.load().catch(() => null);
  const found = files === null ? undefined : await detect(files).catch(() => undefined);
  if (found !== undefined) put(machineFilesKey("example", project.id), found);
}

/** A project's files run (if they are still the ones it has), its answer put. */
async function detectOwn(key: string, files: ProjectFiles, at: number) {
  const found = await detect(files).catch(() => undefined);
  if (found !== undefined && at === generation && seen.get(key) === files) put(key, found);
}

/** The reader's projects of a kind changed: each whose files did is run again a moment later; one gone is forgotten. */
function onProjects(kind: Exclude<ProjectKind, "example">, projects: readonly SpaceProject[]) {
  const keys = new Set(projects.map((project) => machineFilesKey(kind, project.path)));
  for (const key of [...seen.keys()]) {
    if (!key.startsWith(`${kind}:`) || keys.has(key)) continue;
    seen.delete(key);
    clearTimeout(timers.get(key));
    timers.delete(key);
    put(key, undefined);
  }
  for (const project of projects) {
    const key = machineFilesKey(kind, project.path);
    const before = seen.get(key);
    if (before === project.files) continue;
    seen.set(key, project.files);
    clearTimeout(timers.get(key));
    const at = generation;
    const run = () => {
      timers.delete(key);
      void detectOwn(key, project.files, at);
    };
    // A project met for the first time is run at once; a change to one, once the changes stop.
    if (before === undefined) run();
    else timers.set(key, setTimeout(run, DETECT_DELAY_MS));
  }
}

const localProjects = () => localFolderSnapshot()?.projects ?? [];

function start() {
  if (!shippedStarted) {
    shippedStarted = true;
    for (const project of SHIPPED_PROJECTS) void detectShipped(project);
  }
  if (unsubscribeStores === null) {
    const offMine = subscribeMyProjects(() => onProjects("mine", myProjectsSnapshot().projects));
    const offLocal = subscribeLocalFolder(() => onProjects("local", localProjects()));
    unsubscribeStores = () => {
      offMine();
      offLocal();
    };
    onProjects("mine", myProjectsSnapshot().projects);
    onProjects("local", localProjects());
  }
}

/** For `useSyncExternalStore`: the answers, and their changes. The first reader starts the work. */
export function subscribeMachineFiles(listener: () => void) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}
export const machineFilesSnapshot = (): MachineFilesSnapshot => snapshot;

/**
 * Start again (the tests', after `resetMyProjects`): the reader's projects forgotten and read from the next store;
 * the shipped examples' answers kept, as they can't change.
 */
export function resetMachineFiles() {
  generation++;
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  seen.clear();
  unsubscribeStores?.();
  unsubscribeStores = null;
  snapshot = Object.fromEntries(Object.entries(snapshot).filter(([key]) => key.startsWith("example:")));
}
