/**
 * **The playground's compile step**: the editor's text → an XState machine, or an error with its place.
 *
 * Two inputs are accepted:
 * 1. **A module**, as Stately's Code tab exports it (TypeScript, `import { setup } from "xstate"`,
 *    `export const machine = setup({...}).createMachine({...})`): sucrase strips the types and turns the imports
 *    into `require`, then the code runs with a `require` that knows only the modules given (`xstate`, and the
 *    repo's evaluator for Settle's machines). The machine is the export named `machine`, else the first export
 *    that is one. A module may also export `payloads` — a sample payload per event type, which the simulation
 *    sends when its own payload field is empty.
 * 2. **A JSON machine config** (`{ "id": …, "initial": …, "states": … }`) → `createMachine(config)`.
 *
 * Every transition is resolved here (`chartOf` walks them all), so a target that names no state fails the
 * compile instead of the chart.
 */
import * as xstate from "xstate";
import { createMachine, type AnyStateMachine } from "xstate";
import { transform } from "sucrase";

import { decide } from "../engine";
import { chartOf, type Chart } from "./chartModel";

/**
 * What went wrong: `raw` is the parser's, XState's or the code's own message (English, shown as data); the other
 * kinds are the playground's own, worded by the screen (`machines.playground.errors.<kind>`).
 */
export type CompileError = {
  kind: "raw" | "empty" | "notObject" | "noMachine" | "badImport";
  message: string;
  /** `badImport`: the module asked for. */
  module?: string;
  line?: number;
  column?: number;
};

/** Thrown by the module's `require` for a module it doesn't offer. */
class BadImport extends Error {
  readonly module: string;
  constructor(module: string) {
    super(`Cannot import "${module}" here`);
    this.module = module;
  }
}

export type Compiled = {
  machine: AnyStateMachine;
  /** What the text was. */
  source: "module" | "json";
  /** The module's `payloads` export: a sample payload per event type. */
  payloads: Record<string, Record<string, unknown>>;
  chart: Chart;
};

export type CompileResult = { ok: true; value: Compiled } | { ok: false; error: CompileError };

/** The one module name the evaluator is offered under, besides `xstate`. */
export const EVALUATOR_MODULE = "@settle/evaluator";

/** What a module's `require` may load: XState (the app's own) and Settle's evaluator. */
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

/** `line N column M` (V8's and Firefox's JSON.parse), else `position N` counted into the text. */
function jsonErrorPlace(message: string, text: string): { line?: number; column?: number } {
  const lc = /line (\d+) column (\d+)/.exec(message);
  if (lc) return { line: Number(lc[1]), column: Number(lc[2]) };
  const pos = /position (\d+)/.exec(message);
  if (!pos) return {};
  const before = text.slice(0, Number(pos[1]));
  const lines = before.split("\n");
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

/** `new Function` puts two lines before the body (V8); sucrase keeps the source's lines. */
const FUNCTION_HEADER_LINES = 2;

/** A run-time error's place in the source, from a V8 stack (`<anonymous>:L:C`); absent elsewhere. */
function runtimeErrorPlace(error: unknown): { line?: number; column?: number } {
  const stack = error instanceof Error ? (error.stack ?? "") : "";
  const m = /<anonymous>:(\d+):(\d+)/.exec(stack);
  if (!m) return {};
  const line = Number(m[1]) - FUNCTION_HEADER_LINES;
  return line >= 1 ? { line, column: Number(m[2]) } : {};
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

function finish(machine: AnyStateMachine, source: Compiled["source"], payloads: Compiled["payloads"]): CompileResult {
  try {
    return { ok: true, value: { machine, source, payloads, chart: chartOf(machine) } };
  } catch (error) {
    return { ok: false, error: { kind: "raw", message: messageOf(error) } };
  }
}

function compileJson(code: string): CompileResult {
  let config: unknown;
  try {
    config = JSON.parse(code);
  } catch (error) {
    const message = messageOf(error);
    return { ok: false, error: { kind: "raw", message, ...jsonErrorPlace(message, code) } };
  }
  if (typeof config !== "object" || config === null || Array.isArray(config)) {
    return { ok: false, error: { kind: "notObject", message: "A JSON machine is an object" } };
  }
  try {
    return finish(createMachine(config as never), "json", {});
  } catch (error) {
    return { ok: false, error: { kind: "raw", message: messageOf(error) } };
  }
}

function compileModule(code: string, modules: Readonly<Record<string, unknown>>): CompileResult {
  let js: string;
  try {
    js = transform(code, { transforms: ["typescript", "imports"], production: true }).code;
  } catch (error) {
    // Sucrase's syntax errors carry `loc` (1-based line, 0-based column).
    const loc = (error as { loc?: { line: number; column: number } }).loc;
    return { ok: false, error: { kind: "raw", message: messageOf(error), ...(loc ? { line: loc.line, column: loc.column + 1 } : {}) } };
  }
  const exports: Record<string, unknown> = {};
  const module = { exports };
  const require = (name: string) => {
    if (Object.hasOwn(modules, name)) return modules[name];
    throw new BadImport(name);
  };
  try {
    // The editor's own code, run in the reader's own page — as the browser's console would.
    new Function("require", "exports", "module", js)(require, exports, module);
  } catch (error) {
    if (error instanceof BadImport) return { ok: false, error: { kind: "badImport", message: error.message, module: error.module } };
    return { ok: false, error: { kind: "raw", message: messageOf(error), ...runtimeErrorPlace(error) } };
  }
  const out = module.exports as Record<string, unknown>;
  const machine = isMachine(out)
    ? out
    : isMachine(out.machine)
      ? out.machine
      : Object.values(out).find(isMachine);
  if (machine === undefined) {
    return { ok: false, error: { kind: "noMachine", message: "No machine is exported" } };
  }
  const payloads = typeof out.payloads === "object" && out.payloads !== null ? (out.payloads as Compiled["payloads"]) : {};
  return finish(machine, "module", payloads);
}

/** The editor's text → a machine (with its chart), or the error and where it is. */
export function compileMachine(code: string, modules: Readonly<Record<string, unknown>> = PLAYGROUND_MODULES): CompileResult {
  if (code.trim() === "") return { ok: false, error: { kind: "empty", message: "Nothing to compile" } };
  return code.trimStart().startsWith("{") ? compileJson(code) : compileModule(code, modules);
}
