/**
 * **The project loader**: a project's files → its entry's exports, loaded as Node or Vite would load the same folder
 * from disk, so a project behaves alike in the app and on disk (the shipped ones are type-checked there by the
 * repo's `tsc`, `examples/tsconfig.json`).
 *
 * - **A project** is `{ path: text }`: paths relative to its folder, `/`-separated, no leading `./` (`main.ts`,
 *   `lib/utils.ts`). Its entry is `main.ts` ({@link ENTRY_FILE}).
 * - **Each file** is TypeScript (or JavaScript) turned into CommonJS by sucrase, its lines kept, and run with a
 *   `require` of its own; a `.json` file is its parsed value.
 * - **Relative imports resolve** as Node's and Vite's do ({@link resolveImport}); `..` may climb to the project's
 *   folder, never above it. **Bare imports** come only from the allow-list given (`xstate`).
 * - **Modules are cached**, each run once, and a **cycle** gets the importer's exports as they are at that moment,
 *   as CommonJS does (sucrase reads an import's names off the module object at use, so a name filled in later is
 *   seen once it is).
 * - **Errors name the file, the line and the column**: a syntax error (sucrase's place), a throw while the files are
 *   imported (the first frame of the stack in one of the project's files: each file runs under a `sourceURL` of its
 *   own), an import that names no file, a bare module not offered, an import outside the project.
 *
 * - **Every file can be run** ({@link loadEveryFile}), not only those the entry reaches, in the entry's module cache:
 *   what tells which files export a machine (`machineExports.ts`).
 *
 * Pure: no React, no storage; the compile step (`../playground/compile.ts`) takes the machine from the exports.
 */
import { transform } from "sucrase";

import { ENTRY_FILE, type ProjectFiles } from "./projectFiles";

/**
 * What went wrong, and where: `file` is the project's file it happened in (absent: the project as a whole), `line`
 * and `column` 1-based. `raw` carries the parser's, the runtime's or the code's own message (English, shown as data);
 * the other kinds are the loader's own, worded by the screen; `module` is the import they are about.
 */
export type LoadError = {
  kind: "raw" | "badImport" | "notFound" | "outside" | "noEntry";
  message: string;
  file?: string;
  module?: string;
  line?: number;
  column?: number;
};

export type LoadResult = { ok: true; exports: Record<string, unknown> } | { ok: false; error: LoadError };

/** Where an import leads: a file of the project, or why it leads nowhere. */
export type Resolution = { ok: true; path: string } | { ok: false; reason: "notFound" | "outside" };

/** `./x`, `../x`, `.` and `..`: a path in the project, against the importer's folder. */
export const isRelativeSpecifier = (specifier: string) =>
  specifier === "." || specifier === ".." || specifier.startsWith("./") || specifier.startsWith("../");

/** The folder a file sits in (`lib/a.ts` → `lib`; `main.ts` → ``). */
const folderOf = (path: string) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");

/** `a/./b/../c` → `a/c`; `null` when it climbs above the project's folder. */
export function normalizePath(path: string): string | null {
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (out.length === 0) return null;
      out.pop();
    } else out.push(part);
  }
  return out.join("/");
}

/**
 * **An import's file**, as Node (and TypeScript's `bundler` resolution, and Vite) would find it, tried in order:
 * 1. the path as written, when it is a file (`./station.ts`, `./data.json`);
 * 2. a `.js` name for its `.ts` file, `.mjs` for `.mts` (`./station.js` → `station.ts`, the NodeNext way of writing it);
 * 3. the path with `.ts`, then `.js` (`./station` → `station.ts`);
 * 4. the path as a folder: its `index.ts`, then `index.js` (`./lib` → `lib/index.ts`).
 *
 * An absolute path (`/x`) or one that climbs above the project's folder is `outside`; one that finds no file,
 * `notFound`. Bare specifiers (`xstate`) are not resolved here: they are the allow-list's.
 */
export function resolveImport(from: string, specifier: string, files: ProjectFiles): Resolution {
  if (specifier.startsWith("/")) return { ok: false, reason: "outside" };
  const base = folderOf(from);
  const target = normalizePath(base === "" ? specifier : `${base}/${specifier}`);
  if (target === null) return { ok: false, reason: "outside" };
  const has = (path: string) => path !== "" && Object.hasOwn(files, path);
  const swapped = target.endsWith(".js") ? [`${target.slice(0, -3)}.ts`] : target.endsWith(".mjs") ? [`${target.slice(0, -4)}.mts`] : [];
  const dir = target === "" ? "" : `${target}/`;
  const candidates = [target, ...swapped, `${target}.ts`, `${target}.js`, `${dir}index.ts`, `${dir}index.js`];
  const found = candidates.find(has);
  return found === undefined ? { ok: false, reason: "notFound" } : { ok: true, path: found };
}

/** The 1-based line and column of `offset` in `text`. */
function placeAt(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset).split("\n");
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

/** Where `specifier` is imported in `source`: its first quoted occurrence (`"./x"` or `'./x'`), if any. */
function importPlace(source: string, specifier: string): { line?: number; column?: number } {
  const offsets = [`"${specifier}"`, `'${specifier}'`].map((quoted) => source.indexOf(quoted)).filter((at) => at >= 0);
  return offsets.length === 0 ? {} : placeAt(source, Math.min(...offsets));
}

/** `line N column M` (V8's and Firefox's JSON.parse), else `position N` counted into the text. */
export function jsonErrorPlace(message: string, text: string): { line?: number; column?: number } {
  const lc = /line (\d+) column (\d+)/.exec(message);
  if (lc) return { line: Number(lc[1]), column: Number(lc[2]) };
  const pos = /position (\d+)/.exec(message);
  return pos ? placeAt(text, Number(pos[1])) : {};
}

/** The scheme each file runs under (`//# sourceURL`), so a stack names the project's file. */
const SOURCE_URL_PREFIX = "xstate-online-editor-project:///";
/** `new Function` puts two lines before the body (V8); sucrase keeps the source's lines. */
const FUNCTION_HEADER_LINES = 2;

/** A throw's place in the project: the first frame of its stack in one of the project's files (V8's and Firefox's). */
function runtimePlace(error: unknown): { file?: string; line?: number; column?: number } {
  const stack = error instanceof Error ? (error.stack ?? "") : "";
  const m = /xstate-online-editor-project:\/\/\/([^\s():]+):(\d+):(\d+)/.exec(stack);
  if (!m) return {};
  const line = Number(m[2]) - FUNCTION_HEADER_LINES;
  return { file: decodeURI(m[1]), ...(line >= 1 ? { line, column: Number(m[3]) } : {}) };
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Thrown through the files' `require`s to the top, carrying the first error. */
class LoadFailure extends Error {
  readonly error: LoadError;
  constructor(error: LoadError) {
    super(error.message);
    this.error = error;
  }
}

/** The file → CommonJS (sucrase), or the syntax error at its place (sucrase's `loc`, its column taken as it gives it). */
function transformFile(path: string, source: string): string {
  try {
    // Every import kept, used or not, as on disk under `verbatimModuleSyntax` (`examples/tsconfig.json`): an import
    // runs its file. `import type` is still removed.
    return transform(source, { transforms: ["typescript", "imports"], production: true, keepUnusedImports: true }).code;
  } catch (error) {
    // Sucrase's syntax errors carry `loc`: a 1-based line, and a column that, 1-based, is the offending token's end.
    const loc = (error as { loc?: { line: number; column: number } }).loc;
    throw new LoadFailure({ kind: "raw", message: messageOf(error), file: path, ...(loc ? { line: loc.line, column: loc.column + 1 } : {}) });
  }
}

/** A project's files run in one module cache: `run` loads a file (and what it imports) as a root of its own. */
function moduleRunner(files: ProjectFiles, modules: Readonly<Record<string, unknown>>) {
  // Each file's module object, made before it runs: a cycle back to it gets its exports so far. A file whose run
  // throws leaves the cache again, so a later root that imports it runs it anew (and meets the same error).
  const cache = new Map<string, { exports: Record<string, unknown> }>();
  // The files whose run finished, in the order they finished: a file after everything it imports (but a cycle).
  const finished: string[] = [];

  const load = (path: string): unknown => {
    const cached = cache.get(path);
    if (cached !== undefined) return cached.exports;
    const source = files[path];
    if (path.endsWith(".json")) {
      try {
        const module = { exports: JSON.parse(source) as Record<string, unknown> };
        cache.set(path, module);
        finished.push(path);
        return module.exports;
      } catch (error) {
        const message = messageOf(error);
        throw new LoadFailure({ kind: "raw", message, file: path, ...jsonErrorPlace(message, source) });
      }
    }
    const js = transformFile(path, source);
    const module: { exports: Record<string, unknown> } = { exports: {} };
    cache.set(path, module);
    const require = (specifier: string): unknown => {
      if (!isRelativeSpecifier(specifier) && !specifier.startsWith("/")) {
        if (Object.hasOwn(modules, specifier)) return modules[specifier];
        throw new LoadFailure({ kind: "badImport", message: `Cannot import "${specifier}" here`, module: specifier, file: path, ...importPlace(source, specifier) });
      }
      const found = resolveImport(path, specifier, files);
      if (!found.ok) {
        const message = found.reason === "outside" ? `"${specifier}" is outside the project` : `Cannot find "${specifier}" from ${path}`;
        throw new LoadFailure({ kind: found.reason, message, module: specifier, file: path, ...importPlace(source, specifier) });
      }
      return load(found.path);
    };
    try {
      // The project's own code, run in the reader's own page — as the browser's console would.
      new Function("require", "exports", "module", `${js}\n//# sourceURL=${SOURCE_URL_PREFIX}${encodeURI(path)}`)(require, module.exports, module);
    } catch (error) {
      cache.delete(path);
      if (error instanceof LoadFailure) throw error;
      const place = runtimePlace(error);
      throw new LoadFailure({ kind: "raw", message: messageOf(error), ...(place.file === undefined ? { file: path } : place) });
    }
    finished.push(path);
    return module.exports;
  };

  const run = (path: string): LoadResult => {
    if (!Object.hasOwn(files, path)) {
      return { ok: false, error: { kind: "noEntry", message: `The project has no ${path}`, file: path } };
    }
    try {
      return { ok: true, exports: load(path) as Record<string, unknown> };
    } catch (error) {
      if (error instanceof LoadFailure) return { ok: false, error: error.error };
      throw error;
    }
  };
  return { run, cache, finished };
}

/**
 * **Load a project**: run its `entry` and every file it imports, and return the entry's exports — or the first
 * error, with its file and place. `modules` is the allow-list of bare imports (name → the module's exports).
 */
export function loadProject(files: ProjectFiles, modules: Readonly<Record<string, unknown>>, entry: string = ENTRY_FILE): LoadResult {
  return moduleRunner(files, modules).run(entry);
}

/** What {@link loadEveryFile} gives: the entry's result, as {@link loadProject}'s, and each file's own. */
export type EveryFileResult = {
  entry: LoadResult;
  /**
   * Each of the project's files: its exports once run, or why it couldn't be — its own error when it fails on its
   * own (an error in a file it imports counts as its own). **In the order the files finished running**, each after
   * the files it imports (but in a cycle), then the failures: a value exported by several files (a re-export) is
   * first met in the file that made it.
   */
  files: ReadonlyMap<string, LoadResult>;
};

/**
 * **Load every file of a project**, not only those its entry reaches: the entry first (its result is
 * {@link loadProject}'s, its error the project's), then each other file as a root of its own, in path order, in the
 * **same module cache**: a file the entry imported is not run again, so a value it exports is the very object the
 * entry's machine uses. A file that fails is no error of the project's: its result says why, and the others still
 * run. `.json` files are parsed as imported.
 */
export function loadEveryFile(files: ProjectFiles, modules: Readonly<Record<string, unknown>>, entry: string = ENTRY_FILE): EveryFileResult {
  const runner = moduleRunner(files, modules);
  const entryResult = runner.run(entry);
  const failed = new Map<string, LoadResult>();
  if (!entryResult.ok && Object.hasOwn(files, entry)) failed.set(entry, entryResult);
  for (const path of Object.keys(files).sort()) {
    if (path === entry || runner.cache.has(path)) continue;
    const result = runner.run(path);
    if (!result.ok) failed.set(path, result);
  }
  const out = new Map<string, LoadResult>();
  for (const path of runner.finished) out.set(path, { ok: true, exports: runner.cache.get(path)!.exports });
  for (const [path, result] of failed) out.set(path, result);
  return { entry: entryResult, files: out };
}
