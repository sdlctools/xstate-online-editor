import { evaluate } from "@mdx-js/mdx";
import type { MDXContent } from "mdx/types";
import * as runtime from "react/jsx-runtime";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";

/**
 * **MDX compiled in the browser** — the dev-only MDX editor's one use of a
 * compiler the shipped app never carries (articles are compiled at build time
 * by `@mdx-js/rollup`, `vite.config.ts`). The source is compiled and run as
 * it is typed; the components it names are not imported but handed to the
 * result, exactly as `ArticleBody` hands them to a built article.
 *
 * **Imports.** A built article may `import photo from "./photo.png"` — an
 * image beside it — or load a file lazily, `load={() => import("./x.png")}`.
 * Here there is no bundler to read the file, so before compiling:
 *
 * - an import line is replaced, on the same line (an error's line number
 *   stays the editor's), by `export const photo = "<the file's URL>"`;
 * - an `import("…")` the resolver knows becomes a call to a loader this
 *   module installs on `globalThis` (`IMPORTER`) — the compiled document
 *   runs in no module of its own, so it has no other way to reach one — and
 *   is still read only when the embed asks for it.
 *
 * Any other import line is an error. Neither is touched inside a fenced code
 * block, where an article shows its markup.
 *
 * **Source lines.** Before each top-level block the document gets a marker,
 * `<MdxEditorSourceLine line="12" />` (`SOURCE_LINE_COMPONENT`), which the
 * editor draws as an empty, zero-height element carrying `data-source-line`:
 * where that line's block sits in the preview, so the two panes can scroll
 * together (`scrollSync.ts`). Imports keep their lines, so the numbers are the
 * editor's.
 *
 * **Frontmatter** is parsed out as the build parses it
 * (`remark-frontmatter`), so a `---` block draws nothing and takes no marker.
 * The editor keeps the metadata in its own tab, so the Content tab holds the
 * body alone; this is the safety net for a block pasted into it.
 *
 * **GitHub's Markdown** (`remark-gfm`) — tables above all — as the
 * build has it, so the preview draws what the Blog will.
 */

/** The component the source-line markers name — the editor supplies it beside the article components. */
export const SOURCE_LINE_COMPONENT = "MdxEditorSourceLine";

/** The little of an MDX syntax tree the markers need. */
type SyntaxNode = { type: string; position?: { start: { line: number } }; children?: SyntaxNode[] };

/** The top-level blocks that draw nothing of their own: an `export`, a `{/* comment *\/}`, the frontmatter. */
const UNDRAWN = new Set(["mdxjsEsm", "mdxFlowExpression", "yaml"]);

/** A remark plugin: a source-line marker before each top-level block. */
const remarkSourceLines = () => (tree: SyntaxNode) => {
  tree.children = (tree.children ?? []).flatMap((node) => {
    const line = node.position?.start.line;
    if (line === undefined || UNDRAWN.has(node.type)) return [node];
    const marker = {
      type: "mdxJsxFlowElement",
      name: SOURCE_LINE_COMPONENT,
      attributes: [{ type: "mdxJsxAttribute", name: "line", value: String(line) }],
      children: [],
    };
    return [marker, node];
  });
};

/** The compiled document, or why it would not compile. */
export type CompileResult =
  | { ok: true; Content: MDXContent }
  | { ok: false; message: string; line?: number; column?: number };

/** How an article's imports are read. */
export type ImportResolver = {
  /** The file a specifier names, as a key `load` takes — `undefined` for no such file. */
  keyOf: (specifier: string) => string | undefined;
  /** What the import binds — an image's URL — by its key. */
  load: (key: string) => Promise<string>;
};

/** The global the rewritten `import("…")`s call. */
const IMPORTER = "__mdxEditorImport";

/** `import name from "spec"` on a line of its own — the only import an article uses. */
const IMPORT_LINE = /^import\s+([A-Za-z_$][\w$]*)\s+from\s+(["'])([^"']+)\2\s*;?\s*$/;
/** Any other line starting an import — reported rather than left to fail inside the compiler. */
const OTHER_IMPORT = /^import[\s{*]/;
/** `import("spec")` — a lazy load inside an expression. */
const DYNAMIC_IMPORT = /\bimport\(\s*(["'])([^"']+)\1\s*\)/g;
/** A fence opening or closing a code block — its marker, three or more backticks or tildes. */
const FENCE = /^\s{0,3}(`{3,}|~{3,})/;

/** Imports resolved, line for line — or the first import line that would not resolve. */
export const resolveImports = async (
  source: string,
  resolver: ImportResolver,
): Promise<{ ok: true; source: string } | { ok: false; message: string; line: number }> => {
  const lines = source.split("\n");
  let fence: string | undefined;
  for (const [index, text] of lines.entries()) {
    const marker = FENCE.exec(text)?.[1];
    if (marker !== undefined && (fence === undefined || (marker[0] === fence[0] && marker.length >= fence.length))) {
      fence = fence === undefined ? marker : undefined;
      continue;
    }
    if (fence !== undefined) continue;

    const match = IMPORT_LINE.exec(text);
    if (match !== null) {
      const [, name, , specifier] = match;
      const key = resolver.keyOf(specifier);
      if (key === undefined) return { ok: false, line: index + 1, message: `Cannot resolve "${specifier}" — only an image beside the article (.png, .jpg, .webp, .gif) can be imported.` };
      lines[index] = `export const ${name} = ${JSON.stringify(await resolver.load(key))}`;
    } else if (OTHER_IMPORT.test(text)) {
      return { ok: false, line: index + 1, message: 'Only a default import of an image beside the article is supported: import photo from "./photo.png"' };
    } else {
      lines[index] = text.replace(DYNAMIC_IMPORT, (call, _quote: string, specifier: string) => {
        const key = resolver.keyOf(specifier);
        return key === undefined ? call : `globalThis.${IMPORTER}(${JSON.stringify(key)})`;
      });
    }
  }
  return { ok: true, source: lines.join("\n") };
};

/** What a compiler error says, and where. */
const describeError = (error: unknown): Extract<CompileResult, { ok: false }> => {
  if (error !== null && typeof error === "object") {
    type Point = { line?: unknown; column?: unknown };
    const { reason, message, line, column, place } = error as Point & { reason?: unknown; message?: unknown; place?: Point & { start?: Point } };
    const text = typeof reason === "string" ? reason : typeof message === "string" ? message : String(error);
    // Where: the message's own `line` / `column`, else its `place` (a point, or a range's start).
    // A message about the end of the document carries neither — its words end on "(3:1-3:11)".
    const written = /\((\d+):(\d+)(?:-\d+:\d+)?\)$/.exec(text);
    const at = [{ line, column }, place?.start, place, written === null ? undefined : { line: Number(written[1]), column: Number(written[2]) }].find(
      (point) => typeof point?.line === "number",
    );
    return {
      ok: false,
      // The position is said apart — the message without its "(3:1-3:11)".
      message: at === undefined ? text : text.replace(/\s*\(\d+:\d+(?:-\d+:\d+)?\)$/, ""),
      line: at === undefined ? undefined : (at.line as number),
      column: typeof at?.column === "number" ? at.column : undefined,
    };
  }
  return { ok: false, message: String(error) };
};

/** Compile and run an MDX document. Never throws: a document that will not compile is a result. */
export const compileMdx = async (source: string, resolver: ImportResolver): Promise<CompileResult> => {
  const resolved = await resolveImports(source, resolver);
  (globalThis as Record<string, unknown>)[IMPORTER] = async (key: string) => ({ default: await resolver.load(key) });
  if (!resolved.ok) return { ok: false, message: resolved.message, line: resolved.line };
  try {
    const { default: Content } = await evaluate(resolved.source, { ...runtime, development: false, remarkPlugins: [remarkFrontmatter, remarkGfm, remarkSourceLines] });
    return { ok: true, Content };
  } catch (error) {
    return describeError(error);
  }
};
