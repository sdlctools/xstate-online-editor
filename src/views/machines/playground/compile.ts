/**
 * **The compile step**: a project's files → an XState machine, or an error with its file and place.
 *
 * A project is a folder of modules as Stately's Code tab exports one (TypeScript, `import { setup } from "xstate"`,
 * `export const machine = setup({...}).createMachine({...})`), importing each other by relative paths: the loader
 * (`../projects/loader.ts`) runs its entry, `main.ts`, and what it imports, with a `require` that knows only the
 * project's files and the modules given (`xstate`, and the repo's evaluator for Settle's machines). The machine is
 * the entry's export named `machine`, else the entry's exports themselves when they are one, else its first export
 * that is one. The entry may also export `payloads` — a sample payload per event type, which the simulation sends
 * when its own payload field is empty.
 *
 * Every transition is resolved here (`chartOf` walks them all), so a target that names no state fails the
 * compile instead of the chart.
 */
import * as xstate from "xstate";
import type { AnyStateMachine } from "xstate";

import { decide } from "../engine";
import { loadProject, type LoadError } from "../projects/loader";
import { ENTRY_FILE, type ProjectFiles } from "../projects/projectFiles";
import { chartOf, type Chart } from "./chartModel";

/**
 * What went wrong, and in which file (`file`; absent: the project as a whole): the loader's errors, and the compile
 * step's own — `empty` (the entry has no code) and `noMachine` (it exports none). `raw` is the parser's, XState's or
 * the code's own message (English, shown as data); the other kinds are worded by the screen
 * (`machines.playground.errors.<kind>`).
 */
export type CompileError = Omit<LoadError, "kind"> & { kind: LoadError["kind"] | "empty" | "noMachine" };

export type Compiled = {
  machine: AnyStateMachine;
  /** The entry's `payloads` export: a sample payload per event type. */
  payloads: Record<string, Record<string, unknown>>;
  chart: Chart;
};

export type CompileResult = { ok: true; value: Compiled } | { ok: false; error: CompileError };

/** The one module name the evaluator is offered under, besides `xstate`. */
export const EVALUATOR_MODULE = "@settle/evaluator";

/** What a project's bare imports may load: XState (the app's own) and Settle's evaluator. */
export const PLAYGROUND_MODULES: Readonly<Record<string, unknown>> = {
  xstate,
  [EVALUATOR_MODULE]: { decide },
};

/** Duck-typed: a value from the module's own `require("xstate")` is the app's XState, but stay lenient. */
export const isMachine = (value: unknown): value is AnyStateMachine =>
  typeof value === "object" &&
  value !== null &&
  "root" in value &&
  "config" in value &&
  typeof (value as { transition?: unknown }).transition === "function";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** A project's files → its machine (with its chart), or the error and where it is. */
export function compileProject(files: ProjectFiles, modules: Readonly<Record<string, unknown>> = PLAYGROUND_MODULES): CompileResult {
  if (Object.hasOwn(files, ENTRY_FILE) && files[ENTRY_FILE].trim() === "") {
    return { ok: false, error: { kind: "empty", message: "Nothing to compile", file: ENTRY_FILE } };
  }
  const loaded = loadProject(files, modules);
  if (!loaded.ok) return { ok: false, error: loaded.error };
  const out = loaded.exports;
  const machine = isMachine(out) ? out : isMachine(out.machine) ? out.machine : Object.values(out).find(isMachine);
  if (machine === undefined) {
    return { ok: false, error: { kind: "noMachine", message: "No machine is exported", file: ENTRY_FILE } };
  }
  const payloads = typeof out.payloads === "object" && out.payloads !== null ? (out.payloads as Compiled["payloads"]) : {};
  try {
    return { ok: true, value: { machine, payloads, chart: chartOf(machine) } };
  } catch (error) {
    return { ok: false, error: { kind: "raw", message: messageOf(error), file: ENTRY_FILE } };
  }
}

/** One module as a project of one file, its entry: what a test, or a machine written as one string, compiles. */
export const compileMachine = (code: string, modules: Readonly<Record<string, unknown>> = PLAYGROUND_MODULES): CompileResult =>
  compileProject({ [ENTRY_FILE]: code }, modules);
