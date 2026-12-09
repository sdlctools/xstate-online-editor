/*
  Reading a source file's imports as text, for the boundary tests
  (`src/design-system/boundary.test.ts`, `src/blocks/boundary.test.ts`). The
  project lints with oxlint, which has no import-boundary rule to configure,
  so the tests glob the files as text (`import.meta.glob(…, { query: "?raw" })`),
  pull out every specifier, resolve a relative one against the importing file
  and check the resolved path — so `../../lib/x` is caught from any depth, and
  a folder that merely *contains* `lib` in its name is not.
*/

/**
 * Block and line comments out, so a specifier named in a comment is not an
 * import. String literals are matched first and kept whole, so a glob's
 * `"./**\/*.tsx"` or a URL's `//` is not taken for a comment.
 */
export const withoutComments = (code: string): string =>
  code.replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (_match, literal?: string) => literal ?? "");

/**
 * **Every module a source text reaches**: `import … from "x"`, `import "x"`,
 * `export … from "x"`, `import("x")`, and the patterns of an
 * `import.meta.glob("x")` / `import.meta.glob(["x", "y"])` — a glob is an
 * import too.
 */
export const importSpecifiersOf = (code: string): string[] => {
  const text = withoutComments(code);
  const plain = [...text.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["']([^"']+)["']/g)].map((match) => match[1]);
  const globs = [...text.matchAll(/\bimport\.meta\.glob\s*(?:<[^(]*>)?\(\s*(\[[^\]]*\]|["'][^"']*["'])/g)].flatMap((match) =>
    [...match[1].matchAll(/["']([^"']+)["']/g)].map((inner) => inner[1]),
  );
  return [...plain, ...globs];
};

/**
 * A specifier as a workspace path. A relative one is resolved against the
 * importing file (`src/design-system/components/tables/X/X.tsx`); a package
 * (`@mui/material/Box`, `react-router`) is returned as it is.
 */
export const resolveSpecifier = (specifier: string, fromFile: string): string => {
  if (!specifier.startsWith(".")) return specifier;
  const dir = fromFile.split("/").slice(0, -1);
  for (const part of specifier.split("/")) {
    if (part === "..") dir.pop();
    else if (part !== "." && part !== "") dir.push(part);
  }
  return dir.join("/");
};

/** Whether a resolved path is `folder` or inside it (`src/lib` matches `src/lib/x` and `src/lib`, not `src/library`). */
export const isWithin = (resolved: string, folder: string): boolean => resolved === folder || resolved.startsWith(`${folder}/`);

/** Whether a specifier is the package `name` or one of its subpaths (`react-router`, `react-router/dom`). */
export const isPackage = (specifier: string, name: string): boolean => specifier === name || specifier.startsWith(`${name}/`);

/**
 * The names a source text imports from `module` by name — `import { Dialog,
 * Tabs as T } from "@mui/material"` gives `["Dialog", "Tabs"]` (type-only
 * names included; a default import is not by name).
 */
export const namedImportsOf = (code: string, module: string): string[] => {
  const escaped = module.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const pattern = new RegExp(`\\bimport\\s+(?:type\\s+)?(?:[\\w$]+\\s*,\\s*)?\\{([^}]*)\\}\\s*from\\s*["']${escaped}["']`, "g");
  return [...withoutComments(code).matchAll(pattern)].flatMap((match) =>
    match[1]
      .split(",")
      .map((part) => part.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0].trim())
      .filter((name) => name !== ""),
  );
};

/**
 * A glob key (`./components/x/X.tsx`, relative to the folder the glob ran
 * in) as a workspace path, given that folder's (`src/design-system`).
 */
export const workspacePathOf = (globKey: string, folder: string): string => resolveSpecifier(globKey, `${folder}/_`);

export const isTestFile = (path: string): boolean => /\.test\.tsx?$/.test(path);
