import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import type { ProjectFiles } from "../views/machines/projects/projectFiles";

/** The shipped example projects on disk (`app/examples/`; the tests run from the app's folder, as `themeSource.ts`'s do). */
export const EXAMPLES_DIR = join(process.cwd(), "examples");

/**
 * **A shipped example's files as they are on disk** (`app/examples/<id>/`), read synchronously — every file but its
 * `agentic-state.json`, keyed by its path in the project — for a test that compiles or runs one without the app's
 * `import.meta.glob` (which `projects/shipped.test.ts` checks reads the same files).
 */
export function exampleFiles(id: string): ProjectFiles {
  const root = join(EXAMPLES_DIR, id);
  const out: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else {
        const key = relative(root, path).split("\\").join("/");
        if (key !== "agentic-state.json") out[key] = readFileSync(path, "utf8");
      }
    }
  };
  walk(root);
  return out;
}
