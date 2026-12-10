import { describe, expect, it } from "vitest";

import { importSpecifiersOf, isPackage, isTestFile, isWithin, resolveSpecifier, workspacePathOf } from "../test/importBoundary";

/*
  The design system's boundary (`docs/design/README.md`, "The tiers"): it is
  generic — no record, no store, no route, no catalog — so nothing under
  `src/design-system/` imports
    - the app: a screen (`src/views/`), its helpers (`src/lib/`), its data
      (`src/data/`), its domain components (`src/blocks/`), its catalogs
      (`src/locales/`, `src/i18n.ts`) or the i18n libraries
      (`react-i18next`, `i18next`) — words arrive as props — and the shell
      (`src/theme/`, the app's provider and its switches; `src/App.tsx`,
      `src/routes.tsx`);
    - from a base component (`components/`), a pattern (`patterns/`) — a
      pattern composes base components, never the other way round;
    - the router (`react-router`): a link arrives as a `LinkTarget`.

  Tests are not checked: a test renders a component the way the app does —
  inside `AppThemeWithLang` (`src/theme/`), with `i18n` loaded, under a
  `MemoryRouter` when it links — and never ships. Text-based, as oxlint has
  no import-boundary rule: the helpers are `src/test/importBoundary.ts`.
*/

const ROOT = "src/design-system";

const sources = import.meta.glob<string>("./**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });

/** Where the app lives — off limits to the whole design system. */
const APP_FOLDERS = ["src/views", "src/lib", "src/data", "src/blocks", "src/locales", "src/i18n", "src/theme", "src/App", "src/routes"];
const I18N_PACKAGES = ["react-i18next", "i18next"];

/** The boundary crossings of one file's source, each as `specifier — why`. */
export const crossingsOf = (code: string, file: string): string[] =>
  importSpecifiersOf(code).flatMap((specifier) => {
    const resolved = resolveSpecifier(specifier, file);
    if (APP_FOLDERS.some((folder) => isWithin(resolved, folder))) return [`${specifier} — the app, not the design system`];
    if (I18N_PACKAGES.some((name) => isPackage(specifier, name))) return [`${specifier} — words are props`];
    if (isPackage(specifier, "react-router")) return [`${specifier} — a link is a LinkTarget`];
    if (isWithin(file, `${ROOT}/components`) && isWithin(resolved, `${ROOT}/patterns`)) return [`${specifier} — a base component never imports a pattern`];
    return [];
  });

const files = Object.keys(sources)
  .filter((path) => !isTestFile(path))
  .map((path) => [workspacePathOf(path, ROOT), path] as const);

describe("the design system's boundary", () => {
  const probe = (lines: string[]) => lines.join("\n");

  it("fails on a probe import of a screen, src/lib, src/data, src/blocks, a catalog, the shell's theme and react-i18next", () => {
    const code = probe([
      'import Screen from "../../../../views/items/ItemsMain";',
      'import { switchedLanguageUrl } from "../../../../lib/languagePath";',
      'import { sampleItems } from "../../../../data/sampleItems";',
      'import { BLOCK_FAMILIES } from "../../../../blocks/families";',
      'import en from "../../../../locales/en";',
      'import i18n from "../../../../i18n";',
      'import AppThemeWithLang from "../../../../theme/AppThemeWithLang";',
      'import { useTranslation } from "react-i18next";',
      'const blocks = import.meta.glob("../../../../blocks/**/*.gallery.tsx");',
    ]);
    expect(crossingsOf(code, `${ROOT}/components/forms/Probe/Probe.tsx`)).toHaveLength(9);
  });

  it("fails on a pattern imported into a base component, by its section or its own file", () => {
    const code = probe([
      'import { SplitPanes } from "../../../patterns/layout";',
      'import TreeView from "../../../patterns/trees/TreeView/TreeView";',
    ]);
    expect(crossingsOf(code, `${ROOT}/components/forms/Probe/Probe.tsx`)).toHaveLength(2);
    expect(crossingsOf(code.replaceAll("../../../patterns", "../.."), `${ROOT}/patterns/trees/Probe/Probe.tsx`)).toEqual([]);
  });

  it("fails on the router anywhere", () => {
    const code = 'import { useNavigate } from "react-router";\nimport { Link } from "react-router/dom";';
    expect(crossingsOf(code, `${ROOT}/components/toolbars/Probe/Probe.tsx`)).toHaveLength(2);
    expect(crossingsOf(code, `${ROOT}/patterns/trees/Probe/Probe.tsx`)).toHaveLength(2);
  });

  it("allows MUI, the theme, other base sections, and a name that merely contains an app folder's", () => {
    const code = probe([
      'import Box from "@mui/material/Box";',
      'import { buildTheme } from "../../../theme";',
      'import { themes } from "../../../themes";',
      'import { IconAction } from "../../toolbars";',
      'import { libraryOf } from "../../../../library";',
      'import { viewsOf } from "./views";',
    ]);
    expect(crossingsOf(code, `${ROOT}/components/forms/Probe/Probe.tsx`)).toEqual([]);
  });

  it("ignores an import named in a comment", () => {
    expect(crossingsOf('// import { x } from "../../../../views/x";\n/* from "react-router" */', `${ROOT}/components/forms/P/P.tsx`)).toEqual([]);
  });

  it("finds the design system's files", () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it.each(files)("%s stays inside the boundary", (file, globKey) => {
    expect(crossingsOf(sources[globKey], file)).toEqual([]);
  });
});
