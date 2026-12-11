/**
 * **Which files of a project define a state machine**: each file run by the loader (`loader.ts`'s
 * {@link loadEveryFile}, every file, not only those the entry reaches), its exports read, and the names of those that
 * are XState machines kept. What the sidebar's robot icons and the actor picker's file names are made of.
 *
 * - **A machine** is an instance of XState's `StateMachine` (the app's own XState, the one a project's
 *   `import … from "xstate"` gets), or, should a machine come from another copy of XState, a value shaped as one
 *   (`config`, `root`, a `transition` function). A promise or callback actor (`fromPromise`) is no machine.
 * - **A file defines a machine** when one of its exports is a machine it is the first to export: a file that
 *   re-exports another's (`export { station } from "./station"`) defines none of its own. Files are taken in the
 *   order they finished running, each after what it imports, so the one that made the machine comes first.
 * - **A file that can't run on its own** (a syntax error, a throw, an import that leads nowhere) is unknown
 *   (`null`), not an error: the project's error is its entry's (`compile.ts`).
 *
 * Pure: no React, no storage.
 */
import { StateMachine, type AnyStateMachine } from "xstate";

import { loadEveryFile, type EveryFileResult } from "./loader";
import type { ProjectFiles } from "./projectFiles";

/** Is `value` an XState state machine? The app's XState's class, else its shape. */
export const isMachine = (value: unknown): value is AnyStateMachine =>
  value instanceof StateMachine ||
  (typeof value === "object" &&
    value !== null &&
    "root" in value &&
    "config" in value &&
    typeof (value as { transition?: unknown }).transition === "function");

/**
 * Each file's machines: its path → the names of the exports that are machines it defines (`["station"]`; `[]`:
 * none), or `null` when the file couldn't be run on its own. Every file of the project has an entry.
 */
export type FileMachines = Readonly<Record<string, readonly string[] | null>>;

/** Where each machine comes from: the machine object → the file that defines it. */
export type MachineSources = ReadonlyMap<AnyStateMachine, string>;

/** A module's export names that are machines, in its own order: `default` for `export default`, or for a module that is one. */
export function machineExportNames(exports: unknown): string[] {
  if (isMachine(exports)) return ["default"];
  if (typeof exports !== "object" || exports === null) return [];
  return Object.entries(exports).flatMap(([name, value]) => (isMachine(value) ? [name] : []));
}

/** A project's files run ({@link loadEveryFile}) → which machines each defines, and the file each machine comes from. */
export function machinesOfFiles(loaded: EveryFileResult["files"]): { files: FileMachines; sources: MachineSources } {
  const files: Record<string, readonly string[] | null> = {};
  const sources = new Map<AnyStateMachine, string>();
  for (const [path, result] of loaded) {
    if (!result.ok) {
      files[path] = null;
      continue;
    }
    const exports: unknown = result.exports;
    const own = machineExportNames(exports).filter((name) => {
      const machine = (name === "default" && isMachine(exports) ? exports : (exports as Record<string, unknown>)[name]) as AnyStateMachine;
      if (sources.has(machine)) return false;
      sources.set(machine, path);
      return true;
    });
    files[path] = own;
  }
  return { files, sources };
}

/** **A project's files → which define a machine**: every file run, in one module cache (`modules`: the bare imports allowed). */
export const detectMachines = (projectFiles: ProjectFiles, modules: Readonly<Record<string, unknown>>): FileMachines =>
  machinesOfFiles(loadEveryFile(projectFiles, modules).files).files;
