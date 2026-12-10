import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { ThemeDefinition } from "../design-system/themes/types";

/*
  **Loading a generated theme file** — how the generator's tests
  ask the question a contributor's machine answers: does the file the
  script writes load back as the theme it was made from, and does it compile?
  No compiler API: the file is imported through the test runner's own
  transform, and type-checked by the project's `tsc` (TypeScript 7).
*/

const ROOT = process.cwd();
const THEMES_DIR = join(ROOT, "src/design-system/themes");
const SCRATCH = join(ROOT, "node_modules/.tmp");
const TSC = join(ROOT, "node_modules/.bin/tsc");

/** A fresh folder inside the repository (where the test runner's module loader reaches), removed after `work`. */
const withScratch = <T>(work: (dir: string) => T): T => {
  mkdirSync(SCRATCH, { recursive: true });
  const dir = mkdtempSync(join(SCRATCH, "theme-source-"));
  const removeIt = () => rmSync(dir, { recursive: true, force: true });
  try {
    const result = work(dir);
    if (result instanceof Promise) return result.finally(removeIt) as T;
    removeIt();
    return result;
  } catch (error) {
    removeIt();
    throw error;
  }
};

/** The file's one import (`import type … from "./types"`) pointed at the real `themes/types.ts`, from anywhere. */
const withTypesImport = (source: string): string => source.replace(/from "\.\/types"/, `from ${JSON.stringify(join(THEMES_DIR, "types.ts"))}`);

/**
 * **Loads a theme file's source** as a module — written to a temporary
 * `.ts` file and imported, so the test runner transforms it as it would the
 * file on disk (its one import is `import type`, which that erases) — and
 * hands back its `exportName`.
 */
export const loadThemeSource = (source: string, exportName: string): Promise<ThemeDefinition> =>
  withScratch(async (dir) => {
    const file = join(dir, "theme.ts");
    writeFileSync(file, source);
    const module = (await import(/* @vite-ignore */ file)) as Record<string, ThemeDefinition>;
    return module[exportName];
  });

/**
 * **Type-checks a theme file's source** as a theme under the app's own
 * compiler options (`tsconfig.app.json`): the file in a temporary project
 * that extends them, checked by `tsc` — never written into the tree. The
 * diagnostics of that one file, as text; none is `[]`.
 */
export const typecheckThemeSource = (source: string, fileName: string): string[] =>
  withScratch((dir) => {
    writeFileSync(join(dir, fileName), withTypesImport(source));
    writeFileSync(
      join(dir, "tsconfig.json"),
      JSON.stringify({
        extends: join(ROOT, "tsconfig.app.json"),
        compilerOptions: { noEmit: true, incremental: false, tsBuildInfoFile: null },
        files: [fileName],
        include: [],
      }),
    );
    const run = spawnSync(TSC, ["-p", dir, "--pretty", "false"], { encoding: "utf8" });
    if (run.error !== undefined) throw run.error;
    const output = `${run.stdout}${run.stderr}`.trim();
    if (run.status === 0) return [];
    // One diagnostic per `file(line,col): error TSnnnn: …`, its continuation lines (indented) kept with it.
    const own = output.split(/\n(?=\S)/).filter((diagnostic) => diagnostic.includes(fileName));
    if (own.length === 0) throw new Error(`tsc failed, but not on ${fileName}:\n${output}`);
    return own;
  });
