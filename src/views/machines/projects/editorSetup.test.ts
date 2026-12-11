import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { buildTheme } from "../../../design-system/theme";
import { themeById } from "../../../design-system/themes/registry";
import { EXAMPLES_DIR } from "../../../test/exampleFiles";
import {
  EDITOR_COMPILER_OPTIONS,
  editorThemeOf,
  extraLibsOf,
  languageOf,
  loaderMarkerOf,
  modelPath,
  monacoColor,
  projectPathOf,
  projectRootOf,
  solidOver,
  type EditorPalette,
} from "./editorSetup";
import { EDITOR_EXTRA_LIBS } from "./editorTypes";

describe("the models' URIs", () => {
  it("put a project's files under its address, and read them back", () => {
    expect(projectRootOf("example", "starter")).toBe("examples/starter");
    expect(projectRootOf("mine", "k3x9")).toBe("projects/k3x9");
    const root = projectRootOf("example", "runtime-v2");
    expect(modelPath(root, "main.ts")).toBe("/examples/runtime-v2/main.ts");
    expect(modelPath(root, "lib/a b.ts")).toBe("/examples/runtime-v2/lib/a b.ts");
    for (const path of ["main.ts", "station.ts", "lib/utils.ts", "lib/a b.ts"]) expect(projectPathOf(root, modelPath(root, path))).toBe(path);
  });

  it("know no file of another project, of node_modules, or the folder itself", () => {
    const root = projectRootOf("mine", "k3x9");
    expect(projectPathOf(root, "/projects/k3x10/main.ts")).toBeNull();
    expect(projectPathOf(root, "/examples/k3x9/main.ts")).toBeNull();
    expect(projectPathOf(root, "/node_modules/xstate/index.d.ts")).toBeNull();
    expect(projectPathOf(root, "/projects/k3x9/")).toBeNull();
  });

  it("read each file in its language", () => {
    expect(["main.ts", "a.mts", "b.js", "c.mjs", "settle.json", "notes.txt"].map(languageOf)).toEqual([
      "typescript",
      "typescript",
      "javascript",
      "javascript",
      "json",
      "plaintext",
    ]);
  });
});

describe("the TypeScript settings", () => {
  it("are app/examples/tsconfig.json's", () => {
    // The file is JSON with comments: each line's own `//` comment dropped.
    const text = readFileSync(join(EXAMPLES_DIR, "tsconfig.json"), "utf8")
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n");
    const options = (JSON.parse(text) as { compilerOptions: Record<string, unknown> }).compilerOptions;
    for (const key of ["strict", "verbatimModuleSyntax", "resolveJsonModule", "skipLibCheck", "noUnusedLocals", "noUnusedParameters", "noFallthroughCasesInSwitch"]) {
      expect(EDITOR_COMPILER_OPTIONS[key as keyof typeof EDITOR_COMPILER_OPTIONS], key).toBe(options[key]);
    }
    expect(options).toMatchObject({ module: "esnext", moduleResolution: "bundler", moduleDetection: "force" });
    // TypeScript's own numbers for them: ESNext, Bundler, Force.
    expect(EDITOR_COMPILER_OPTIONS).toMatchObject({ module: 99, moduleResolution: 100, moduleDetection: 3 });
    expect(EDITOR_COMPILER_OPTIONS.lib).toEqual((options.lib as string[]).map((lib) => lib.toLowerCase()));
  });
});

describe("the bare modules' types", () => {
  it("are XState's declarations at their places under node_modules, its entry, and the evaluator's", () => {
    const libs = extraLibsOf(
      { "/node_modules/xstate/dist/declarations/src/index.d.ts": "export * from './setup';", "/node_modules/other/x.d.ts": "nope" },
      "export declare function decide(): void;",
    );
    expect(libs).toEqual([
      { filePath: "file:///node_modules/xstate/dist/declarations/src/index.d.ts", content: "export * from './setup';" },
      { filePath: "file:///node_modules/xstate/index.d.ts", content: 'export * from "./dist/declarations/src/index";\n' },
      { filePath: "file:///node_modules/@settle/evaluator/index.d.ts", content: "export declare function decide(): void;" },
    ]);
  });

  it("are read from the app's installed xstate and the repo's evaluator", () => {
    const byPath = new Map(EDITOR_EXTRA_LIBS.map((lib) => [lib.filePath, lib.content]));
    expect(byPath.get("file:///node_modules/xstate/dist/declarations/src/setup.d.ts")).toMatch(/export declare function setup</);
    expect(byPath.get("file:///node_modules/xstate/dist/declarations/src/createMachine.d.ts")).toMatch(/export declare function createMachine</);
    expect(byPath.get("file:///node_modules/xstate/dist/declarations/src/index.d.ts")).toBeDefined();
    expect(byPath.get("file:///node_modules/xstate/index.d.ts")).toBeDefined();
    expect(byPath.get("file:///node_modules/@settle/evaluator/index.d.ts")).toMatch(/export function decide\(/);
    // Their imports stay in the package: nothing else to feed in.
    for (const [path, content] of byPath) {
      if (path.startsWith("file:///node_modules/xstate/")) expect(content, path).not.toMatch(/^\s*(import|export)[^;]*from\s+["'][^./]/m);
    }
  });
});

describe("the loader's error as a marker", () => {
  const files = { "main.ts": 'import "./bad";\nexport const machine = 1;\n', "bad.ts": "export const ok = 1;\nthrow new Error();\n" };

  it("sits at the error's line and column, in its file", () => {
    expect(loaderMarkerOf({ file: "bad.ts", line: 2, column: 7 }, "bad on purpose", files, "main.ts")).toEqual({
      path: "bad.ts",
      message: "bad on purpose",
      startLineNumber: 2,
      startColumn: 7,
      endLineNumber: 2,
      endColumn: 7,
    });
  });

  it("covers the quoted import a bad import's place starts", () => {
    const withImport = { "main.ts": 'import { a } from "./missing";\nimport \'./b\';\n' };
    expect(loaderMarkerOf({ file: "main.ts", line: 1, column: 19 }, "m", withImport, "main.ts")).toMatchObject({ startColumn: 19, endColumn: 30 });
    expect(loaderMarkerOf({ file: "main.ts", line: 2, column: 8 }, "m", withImport, "main.ts")).toMatchObject({ startColumn: 8, endColumn: 13 });
  });

  it("runs along the whole line without a column, and the first line without a place; the entry's without a file", () => {
    expect(loaderMarkerOf({ file: "bad.ts", line: 2 }, "m", files, "main.ts")).toMatchObject({ startLineNumber: 2, startColumn: 1, endColumn: 19 });
    expect(loaderMarkerOf({ file: "main.ts" }, "m", files, "main.ts")).toMatchObject({ startLineNumber: 1, startColumn: 1, endColumn: 16 });
    expect(loaderMarkerOf({}, "m", files, "main.ts")).toMatchObject({ path: "main.ts", startLineNumber: 1 });
  });

  it("keeps inside the file, and is none for no error or a file the project hasn't", () => {
    expect(loaderMarkerOf({ file: "bad.ts", line: 99, column: 99 }, "m", files, "main.ts")).toMatchObject({ startLineNumber: 3, startColumn: 1, endColumn: 1 });
    expect(loaderMarkerOf(null, "m", files, "main.ts")).toBeNull();
    expect(loaderMarkerOf({ file: "gone.ts", line: 1 }, "m", files, "main.ts")).toBeNull();
  });
});

describe("the editor's theme", () => {
  const paletteOf = (id: string, scheme: "light" | "dark") => {
    // The app's theme, both schemes in it (as `ProjectEditor` reads it).
    const theme = buildTheme(themeById(id), "both", "ltr") as unknown as { colorSchemes: Record<string, { palette: EditorPalette }> };
    return theme.colorSchemes[scheme].palette;
  };

  it("reads CSS colours as Monaco does, alpha kept, and lays one over a background", () => {
    expect(monacoColor("#2563eb")).toBe("#2563eb");
    expect(monacoColor("#fff")).toBe("#ffffff");
    expect(monacoColor("rgba(0, 0, 0, 0.5)")).toBe("#00000080");
    expect(monacoColor("rgb(255, 0, 0)")).toBe("#ff0000");
    expect(monacoColor("hsl(0, 100%, 50%)")).toBe("#ff0000");
    expect(monacoColor("var(--mui-palette-text-primary)")).toBeNull();
    expect(solidOver("rgba(0, 0, 0, 0.5)", "#ffffff")).toBe("808080");
    expect(solidOver("#123456", "#ffffff")).toBe("123456");
  });

  it("is the scheme's: light on vs, dark on vs-dark, the surfaces and text of the palette", () => {
    for (const scheme of ["light", "dark"] as const) {
      const palette = paletteOf("default", scheme);
      const theme = editorThemeOf(palette, scheme);
      expect(theme.base).toBe(scheme === "dark" ? "vs-dark" : "vs");
      expect(theme.inherit).toBe(true);
      expect(theme.colors["editor.background"]).toBe(monacoColor(palette.background.paper));
      expect(theme.colors["editor.foreground"]).toBe(monacoColor(palette.text.primary));
      expect(theme.colors["editorGutter.background"]).toBe(monacoColor(palette.background.sunken!));
      expect(theme.colors["editorLineNumber.foreground"]).toBe(monacoColor(palette.text.secondary));
      expect(theme.colors["editor.lineHighlightBackground"]).toBe(monacoColor(palette.action.hover));
      expect(theme.colors["editor.selectionBackground"]).toBe(`${monacoColor(palette.primary.main)!.slice(0, 7)}4d`);
      expect(theme.colors.focusBorder).toBe(monacoColor(palette.focusRing!));
      expect(theme.colors["editorBracketHighlight.foreground1"]).toBe(monacoColor(palette.series!.s1));
      expect(theme.colors["editorBracketHighlight.foreground6"]).toBe(monacoColor(palette.series!.s6));
      // Every colour one Monaco reads.
      for (const colour of Object.values(theme.colors)) expect(colour).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
    }
  });

  it("colours the syntax with the palette's text and primary colours only, solid", () => {
    const palette = paletteOf("default", "light");
    const rules = new Map(editorThemeOf(palette, "light").rules.map((rule) => [rule.token, rule]));
    expect(rules.get("keyword")).toEqual({ token: "keyword", foreground: monacoColor(palette.primary.main)!.slice(1), fontStyle: "bold" });
    expect(rules.get("comment")).toEqual({ token: "comment", foreground: solidOver(palette.text.secondary, palette.background.paper), fontStyle: "italic" });
    expect(rules.get("")?.foreground).toBe(solidOver(palette.text.primary, palette.background.paper));
  });

  it("differs from theme to theme", () => {
    const of = (id: string) => editorThemeOf(paletteOf(id, "dark"), "dark").colors["editor.background"];
    expect(of("console")).not.toBe(of("default"));
  });
});
