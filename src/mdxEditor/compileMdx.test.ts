import { describe, expect, it, vi } from "vitest";

import { compileMdx, resolveImports, type ImportResolver } from "./compileMdx";

/*
  The MDX editor's compiler step: an article's imports of an image beside it
  resolved before the browser compiles it — line for line, and never inside
  a fenced code block, where an article shows its markup — then the document
  compiled, or why not and where.
*/

const FILES: Record<string, string> = { "guides/photo.png": "/src/views/blog/articles/guides/photo.png" };

const resolver: ImportResolver = {
  keyOf: (specifier) => (specifier === "./photo.png" ? "guides/photo.png" : undefined),
  load: async (key) => FILES[key],
};

describe("resolveImports", () => {
  it("turns an import line into what it binds, on the same line", async () => {
    const result = await resolveImports('import photo from "./photo.png"\n\n## Title', resolver);
    expect(result).toEqual({ ok: true, source: `export const photo = ${JSON.stringify(FILES["guides/photo.png"])}\n\n## Title` });
  });

  it("turns a lazy import() into a call to the installed loader, the file unread", async () => {
    const load = vi.fn(resolver.load);
    const result = await resolveImports('<Lazy load={() => import("./photo.png")} />', { ...resolver, load });
    expect(result).toEqual({ ok: true, source: '<Lazy load={() => globalThis.__mdxEditorImport("guides/photo.png")} />' });
    expect(load).not.toHaveBeenCalled();
  });

  it("leaves a lazy import() it cannot resolve as written", async () => {
    const text = 'A large file goes in as `load={() => import("./elsewhere.png")}`.';
    expect(await resolveImports(text, resolver)).toEqual({ ok: true, source: text });
  });

  it("leaves imports inside a fenced code block alone", async () => {
    const text = ["```mdx", 'import photo from "./nowhere.png"', "import { x } from 'y'", "```", "", "~~~~", 'import("./photo.png")', "~~~~"].join("\n");
    expect(await resolveImports(text, resolver)).toEqual({ ok: true, source: text });
  });

  it("refuses an import it cannot resolve, and any other import, naming the line", async () => {
    expect(await resolveImports('## A\n\nimport photo from "./nowhere.png"', resolver)).toMatchObject({ ok: false, line: 3, message: expect.stringContaining('"./nowhere.png"') });
    expect(await resolveImports("import { useState } from 'react'", resolver)).toMatchObject({ ok: false, line: 1 });
  });
});

describe("compileMdx", () => {
  it("compiles a document with its exports into a component", async () => {
    expect(await compileMdx("export const x = 1\n\n## Title {x}", resolver)).toMatchObject({ ok: true, Content: expect.any(Function) });
  });

  it("reports a document that will not compile, with its line and column, never throwing", async () => {
    const result = await compileMdx("## Fine\n\n<EmbedRow>\n", resolver);
    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ message: expect.stringContaining("Expected a closing tag for `<EmbedRow>`"), line: 3, column: expect.any(Number) });
  });

  it("reports an import it cannot resolve at its line", async () => {
    expect(await compileMdx('## A\n\nimport x from "./missing.png"', resolver)).toMatchObject({ ok: false, line: 3 });
  });

  it("installs the loader a lazy import() calls, which reads the file then", async () => {
    await compileMdx("## Title", resolver);
    const importer = (globalThis as unknown as { __mdxEditorImport: (key: string) => Promise<{ default: string }> }).__mdxEditorImport;
    expect(await importer("guides/photo.png")).toEqual({ default: FILES["guides/photo.png"] });
  });
});
