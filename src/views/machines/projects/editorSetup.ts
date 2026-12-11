/**
 * **What the Code tab's editor is told**, worked out without the editor: Monaco itself is behind `monacoHost.ts`
 * (loaded when the Code tab first shows, and stood in for by `src/test/fakeMonacoHost.ts` on jsdom), and this module
 * is the pure part both sides share, tested as it is (`editorSetup.test.ts`):
 *
 * - **where a project's files live** for Monaco: a model per file at `file:///<root>/<path>`, the root being the
 *   project's address (`examples/<id>`, `projects/<id>`), so a relative import is a path in the same folder and a bare
 *   one (`xstate`) is found in `file:///node_modules/` above it, as on disk ({@link modelPath}, {@link projectPathOf});
 * - **the TypeScript settings** of those models, `app/examples/tsconfig.json`'s ({@link EDITOR_COMPILER_OPTIONS});
 * - **the types of the bare modules** the loader offers, as extra libraries ({@link extraLibsOf});
 * - **the loader's error as a marker** on its file ({@link loaderMarkerOf});
 * - **the editor's theme** from the app's palette, light or dark ({@link editorThemeOf});
 * - **what the host does** ({@link ProjectEditorHost}), the contract the real host and the fake both keep.
 */
import { decomposeColor, hslToRgb } from "@mui/material/styles";

import { EVALUATOR_MODULE } from "../playground/compile";
import type { ProjectKind } from "./projectNav";
import type { ProjectFiles } from "./projectFiles";

// ─── Models ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A project's folder among the models (`examples/starter`, `projects/k3x9`): its address, so two never share one. */
export const projectRootOf = (kind: ProjectKind, id: string) => `${kind === "example" ? "examples" : "projects"}/${id}`;

/** A file's model path, the `path` of its `file:` URI (`/examples/starter/main.ts`). */
export const modelPath = (root: string, path: string) => `/${root}/${path}`;

/** A model's path back to the project's file (`/examples/starter/lib/a.ts` → `lib/a.ts`); `null` when it is not the project's. */
export function projectPathOf(root: string, uriPath: string): string | null {
  const prefix = `/${root}/`;
  return uriPath.startsWith(prefix) && uriPath.length > prefix.length ? uriPath.slice(prefix.length) : null;
}

/** The language Monaco reads a file in, by its extension. */
export function languageOf(path: string): "typescript" | "javascript" | "json" | "plaintext" {
  if (/\.m?ts$/.test(path)) return "typescript";
  if (/\.m?js$/.test(path)) return "javascript";
  if (path.endsWith(".json")) return "json";
  return "plaintext";
}

// ─── TypeScript ──────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The models' compiler options: `app/examples/tsconfig.json`'s, as TypeScript's own numbers (Monaco's enums stop at
 * `NodeJs`; `Bundler` is 100). `allowNonTsExtensions` is Monaco's, so a model of any name is a script.
 */
export const EDITOR_COMPILER_OPTIONS = {
  target: 99, // ESNext
  lib: ["es2023", "dom"],
  module: 99, // ESNext
  moduleResolution: 100, // Bundler
  moduleDetection: 3, // Force
  verbatimModuleSyntax: true,
  resolveJsonModule: true,
  types: [],
  skipLibCheck: true,
  noEmit: true,
  strict: true,
  noUnusedLocals: true,
  noUnusedParameters: true,
  noFallthroughCasesInSwitch: true,
  allowNonTsExtensions: true,
} as const;

/** A declaration file Monaco's TypeScript reads beside the models (`addExtraLib`). */
export type ExtraLib = { filePath: string; content: string };

/** Where the bare modules' declarations sit: the `node_modules` above every project's folder. */
const NODE_MODULES = "file:///node_modules";

/**
 * **The bare modules' types**, as the extra libraries Monaco's TypeScript resolves an import against:
 * - **`xstate`**: the app's own installed declarations (`xstate`'s `exports` give `dist/xstate.cjs.d.(m)ts` as its types,
 *   which re-export `dist/declarations/src/index.d.ts`; they import nothing outside the package), each at its place
 *   under `file:///node_modules/xstate/`, keyed as read (`/node_modules/xstate/dist/…`), and an `index.d.ts` that is
 *   the package's entry (with no `package.json`, the bundler resolution falls back to it);
 * - **Settle's evaluator** (`@settle/evaluator`): the repo's `engine/evaluator.d.mts` as that package's `index.d.ts`.
 */
export function extraLibsOf(xstate: Readonly<Record<string, string>>, evaluator: string): ExtraLib[] {
  const libs = Object.entries(xstate)
    .filter(([key]) => key.startsWith("/node_modules/xstate/"))
    .map(([key, content]) => ({ filePath: `file://${key}`, content }))
    .sort((a, b) => a.filePath.localeCompare(b.filePath));
  return [
    ...libs,
    { filePath: `${NODE_MODULES}/xstate/index.d.ts`, content: 'export * from "./dist/declarations/src/index";\n' },
    { filePath: `${NODE_MODULES}/${EVALUATOR_MODULE}/index.d.ts`, content: evaluator },
  ];
}

// ─── The loader's error ──────────────────────────────────────────────────────────────────────────────────────────────

/** The owner of the loader's markers, beside TypeScript's own. */
export const LOADER_MARKER_OWNER = "settle";

/** A marker on one of the project's files: 1-based lines and columns, Monaco's `IMarkerData` place and message. */
export type LoaderMarker = {
  path: string;
  message: string;
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
};

/**
 * **The loader's error as a marker**: on its file (the entry when it names none), at its line and column — the
 * quoted string that starts there (an import's specifier: the loader's place for a bad import), else an empty range,
 * which Monaco widens to the word under it — or, without a column, along its whole line (the first line when it has
 * no place). `message` is the error as the screen words it. `null` when the file isn't the
 * project's (a project-wide error) or there is no error.
 */
export function loaderMarkerOf(
  error: { file?: string; line?: number; column?: number } | null,
  message: string,
  files: ProjectFiles,
  entry: string,
): LoaderMarker | null {
  if (error === null) return null;
  const path = error.file ?? entry;
  if (!Object.hasOwn(files, path)) return null;
  const lines = files[path].split("\n");
  const line = Math.min(Math.max(1, error.line ?? 1), lines.length);
  const lineEnd = (lines[line - 1] ?? "").length + 1;
  const text = lines[line - 1] ?? "";
  const place = error.line === undefined || error.column === undefined ? null : Math.min(Math.max(1, error.column), lineEnd);
  // A string from its opening quote to its closing one (1-based, the end exclusive).
  const quote = place === null ? undefined : text[place - 1];
  const close = place !== null && (quote === '"' || quote === "'" || quote === "`") ? text.indexOf(quote, place) : -1;
  return {
    path,
    message,
    startLineNumber: line,
    startColumn: place ?? 1,
    endLineNumber: line,
    endColumn: close >= 0 ? close + 2 : (place ?? lineEnd),
  };
}

// ─── The theme ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the editor's theme reads of a palette: one scheme's, as MUI holds it (`theme.colorSchemes[scheme].palette`). */
export type EditorPalette = {
  text: { primary: string; secondary: string };
  background: { paper: string; sunken?: string };
  primary: { main: string };
  action: { hover: string; selected: string };
  divider: string;
  focusRing?: string;
  series?: Readonly<Record<string, string>>;
};

/** Monaco's `IStandaloneThemeData`, as this module makes it. */
export type EditorThemeData = {
  base: "vs" | "vs-dark";
  inherit: boolean;
  rules: { token: string; foreground?: string; fontStyle?: string }[];
  colors: Record<string, string>;
};

/** The theme's name in Monaco: one, redefined on every change (light/dark, another theme). */
export const EDITOR_THEME_NAME = "settle";

const hex2 = (n: number) =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, "0");

/** A CSS colour as `{ r, g, b, a }` (0–255, alpha 0–1); `null` for one it can't read (a variable). */
function rgbaOf(css: string): { r: number; g: number; b: number; a: number } | null {
  try {
    const { type, values } = decomposeColor(css.startsWith("hsl") ? hslToRgb(css) : css);
    if (type !== "rgb" && type !== "rgba") return null;
    const [r, g, b, a = 1] = values as number[];
    return [r, g, b, a].every(Number.isFinite) ? { r, g, b, a } : null;
  } catch {
    return null;
  }
}

/** A CSS colour as Monaco reads one, `#rrggbb` or `#rrggbbaa`; `null` for one it can't read. */
export function monacoColor(css: string): string | null {
  const c = rgbaOf(css);
  if (c === null) return null;
  return `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${c.a < 1 ? hex2(c.a * 255) : ""}`;
}

/** A colour with alpha laid over `under` (opaque): the solid colour seen, `rrggbb`, as a token rule takes it. */
export function solidOver(css: string, under: string): string | null {
  const c = rgbaOf(css);
  const u = rgbaOf(under);
  if (c === null || u === null) return null;
  const mix = (a: number, b: number) => a * c.a + b * (1 - c.a);
  return `${hex2(mix(c.r, u.r))}${hex2(mix(c.g, u.g))}${hex2(mix(c.b, u.b))}`;
}

/** `css` at `alpha` (its own alpha replaced): a tint of a palette colour. */
function withAlpha(css: string, alpha: number): string | null {
  const c = rgbaOf(css);
  return c === null ? null : `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${hex2(alpha * 255)}`;
}

/**
 * **The editor's theme from the app's palette** (one scheme's): Monaco's light or dark base, with the page's
 * surfaces and text — the paper as the editor's background, the text colours, the sunken surface as the gutter, the
 * hovered row as the current line, the primary colour (tinted) as the selection, the focus ring as the focus border,
 * the series colours as the bracket pairs' — and syntax kept to the colours the contrast test vouches for, as the
 * CodeMirror editor before it had them: keywords and numbers in the primary colour, comments secondary and italic,
 * strings italic, types secondary. A colour it can't read is left to the base.
 */
export function editorThemeOf(palette: EditorPalette, scheme: "light" | "dark"): EditorThemeData {
  const paper = palette.background.paper;
  const solid = (css: string) => solidOver(css, paper) ?? undefined;
  const colors: Record<string, string | null> = {
    "editor.background": monacoColor(paper),
    "editor.foreground": monacoColor(palette.text.primary),
    "editorCursor.foreground": monacoColor(palette.text.primary),
    "editor.lineHighlightBackground": monacoColor(palette.action.hover),
    "editor.lineHighlightBorder": monacoColor(palette.action.hover),
    "editor.selectionBackground": withAlpha(palette.primary.main, 0.3),
    "editor.inactiveSelectionBackground": withAlpha(palette.primary.main, 0.15),
    "editorGutter.background": monacoColor(palette.background.sunken ?? paper),
    "editorLineNumber.foreground": monacoColor(palette.text.secondary),
    "editorLineNumber.activeForeground": monacoColor(palette.text.primary),
    "editorIndentGuide.background1": monacoColor(palette.divider),
    "editorWidget.background": monacoColor(paper),
    "editorWidget.border": monacoColor(palette.divider),
    "editorHoverWidget.background": monacoColor(paper),
    "editorHoverWidget.border": monacoColor(palette.divider),
    "editorSuggestWidget.background": monacoColor(paper),
    "editorSuggestWidget.border": monacoColor(palette.divider),
    "editorBracketMatch.background": monacoColor(palette.action.selected),
    "editorBracketMatch.border": monacoColor(palette.text.secondary),
    focusBorder: monacoColor(palette.focusRing ?? palette.primary.main),
  };
  ["s1", "s2", "s3", "s4", "s5", "s6"].forEach((slot, i) => {
    const colour = palette.series?.[slot];
    if (colour !== undefined) colors[`editorBracketHighlight.foreground${i + 1}`] = monacoColor(colour);
  });
  const rule = (token: string, foreground: string | undefined, fontStyle?: string) => ({
    token,
    ...(foreground !== undefined ? { foreground } : {}),
    ...(fontStyle !== undefined ? { fontStyle } : {}),
  });
  const text = solid(palette.text.primary);
  const secondary = solid(palette.text.secondary);
  const primary = solid(palette.primary.main);
  return {
    base: scheme === "dark" ? "vs-dark" : "vs",
    inherit: true,
    rules: [
      rule("", text),
      rule("keyword", primary, "bold"),
      rule("number", primary),
      rule("comment", secondary, "italic"),
      rule("string", text, "italic"),
      rule("string.escape", text, "italic"),
      rule("regexp", text, "italic"),
      rule("type", secondary),
      rule("type.identifier", secondary),
      rule("identifier", text),
      rule("delimiter", text),
      rule("string.key.json", text),
      rule("string.value.json", text, "italic"),
    ],
    colors: Object.fromEntries(Object.entries(colors).filter((entry): entry is [string, string] => entry[1] !== null)),
  };
}

// ─── The host ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the host tells the page: a model's text changed by the reader (any file: a rename edits several), a file to open. */
export type EditorCallbacks = {
  onEdit: (path: string, text: string) => void;
  /** Go to definition led into another of the project's files: open it (the host reveals the place once it shows). */
  onOpen: (path: string) => void;
};

/** The editor's options the page sets. */
export type EditorOptions = { readOnly: boolean; ariaLabel: string; readOnlyMessage: string; fontFamily: string };

/**
 * **An editor of a project's files** (`monacoHost.ts`'s `createProjectEditor`; `src/test/fakeMonacoHost.ts` on jsdom).
 * The models outlive it (one project's at a time), so a file's undo history survives the Code tab being left.
 */
export type ProjectEditorHost = {
  /**
   * The project's files as models: made for a new file, disposed for a file gone (and every model of another
   * project), and — when `overwrite` (a change from outside the editor: opened, reset, a file added) — given the
   * text when it differs, as an edit that can be undone. A keystroke's change comes from the model already.
   */
  setFiles(root: string, files: ProjectFiles, overwrite: boolean): void;
  /** The file on screen (its scroll and cursor kept per file), and the place go to definition asked for, if any. */
  show(path: string): void;
  setOptions(options: EditorOptions): void;
  /** The cursor to a line (and column), in the middle of the view, the editor focused. */
  reveal(line: number, column?: number): void;
  /** The loader's error on its file, or none: the last one's cleared. */
  setLoaderMarker(marker: LoaderMarker | null): void;
  setTheme(theme: EditorThemeData): void;
  dispose(): void;
};

export type CreateProjectEditor = (container: HTMLElement, callbacks: EditorCallbacks) => ProjectEditorHost;
