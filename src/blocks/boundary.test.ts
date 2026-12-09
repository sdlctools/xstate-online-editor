import { describe, expect, it } from "vitest";

import { importSpecifiersOf, isPackage, isTestFile, isWithin, namedImportsOf, resolveSpecifier, workspacePathOf } from "../test/importBoundary";

/*
  The blocks' boundary (`docs/design/blocks.md`). A block is presentational,
  so nothing under `src/blocks/` that isn't a test imports
    - a screen (`src/views/`) or the shell (`src/App.tsx`, `src/routes.tsx`);
    - the router (`react-router`): a link is a `LinkTarget` the screen passes;
    - where data comes from: the API layer (`src/api/`, once there is one)
      or the app's data (`src/data/`) — a block takes its records as props.
  The rest — `src/lib/`'s types and pure helpers, every tier of the design
  system, MUI, the catalogs through `useTranslation()` — is a block's to use.

  And a block builds from the design system's wrapped jobs, not from the MUI
  atoms they wrap (`MUI_LOCK`): its own `Dialog` or `Table` would quietly go
  round the focus handling, the names and the direction the design system
  carries. Layout atoms (`Box`, `Stack`, `Typography`, `Paper`, `Button`,
  `Chip`) are not locked, nor is `DialogContentText` (a dialog body's text).

  Text-based, as oxlint has no import-boundary rule: the helpers are
  `src/test/importBoundary.ts`.
*/

const ROOT = "src/blocks";

const sources = import.meta.glob<string>("./**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });

/** Off limits: screens, the shell, and where data comes from. */
const FORBIDDEN_FOLDERS = ["src/views", "src/App", "src/routes", "src/api", "src/data"];

/** The MUI atoms the design system wraps, and what to use instead. */
export const MUI_LOCK: readonly { atoms: readonly string[]; use: string }[] = [
  { atoms: ["Dialog", "DialogTitle", "DialogContent", "DialogActions"], use: "BaseDialog, ConfirmDialog, FormDialog… (components/dialogs)" },
  {
    atoms: ["Table", "TableHead", "TableBody", "TableRow", "TableCell", "TableContainer", "TableFooter", "TableSortLabel", "TablePagination"],
    use: "DataTable (patterns/tables), or TableFrame and its cells (components/tables)",
  },
  { atoms: ["Tabs", "Tab"], use: "PanelTabs (components/tabs)" },
  { atoms: ["Switch"], use: "SwitchField (components/forms)" },
  { atoms: ["Snackbar", "SnackbarContent"], use: "useSnackbar() (components/feedback)" },
  { atoms: ["Alert", "AlertTitle"], use: "InlineAlert (components/feedback)" },
  { atoms: ["Tooltip"], use: "IconAction or HintButton (components/toolbars)" },
  { atoms: ["ToggleButtonGroup", "ToggleButton"], use: "SegmentedToggle or ViewToggle (components/forms, components/toolbars)" },
  { atoms: ["Breadcrumbs"], use: "Breadcrumbs (components/navigation)" },
  { atoms: ["Menu", "MenuItem"], use: "AnchoredMenu or ContextMenu (components/menus)" },
  { atoms: ["Pagination"], use: "TablePager (components/tables)" },
  { atoms: ["Slider"], use: "SliderField (components/forms)" },
  { atoms: ["Autocomplete"], use: "SelectAutocomplete, SuggestAutocomplete or ChipsAutocomplete (components/autocompletes)" },
];

const lockedAtom = (name: string) => MUI_LOCK.find(({ atoms }) => atoms.includes(name));

/** The boundary crossings of one block file, each as `what — why`. */
export const crossingsOf = (code: string, file = `${ROOT}/general/Probe/Probe.tsx`): string[] => {
  const byPath = importSpecifiersOf(code).flatMap((specifier) => {
    if (isPackage(specifier, "react-router")) return [`${specifier} — a link is a LinkTarget the screen passes`];
    const resolved = resolveSpecifier(specifier, file);
    if (FORBIDDEN_FOLDERS.some((folder) => isWithin(resolved, folder))) return [`${specifier} — a block is presentational`];
    const atom = specifier.match(/^@mui\/material\/(\w+)$/)?.[1];
    const lock = atom === undefined ? undefined : lockedAtom(atom);
    return lock === undefined ? [] : [`${specifier} — use ${lock.use}`];
  });
  const fromBarrel = namedImportsOf(code, "@mui/material").flatMap((name) => {
    const lock = lockedAtom(name);
    return lock === undefined ? [] : [`${name} from @mui/material — use ${lock.use}`];
  });
  return [...byPath, ...fromBarrel];
};

const files = Object.keys(sources)
  .filter((path) => !isTestFile(path))
  .map((path) => [workspacePathOf(path, ROOT), path] as const);

describe("the blocks' boundary", () => {
  it("fails on a probe import of a screen, the shell, the router, the API layer and the app's data", () => {
    const code = [
      'import ItemsMain from "../../../views/items/ItemsMain";',
      'import { routes } from "../../../routes";',
      'import { useNavigate } from "react-router";',
      'import { Link } from "react-router/dom";',
      'import { getItems } from "../../../api/items";',
      'import { sampleItems } from "../../../data/sampleItems";',
    ].join("\n");
    expect(crossingsOf(code)).toHaveLength(6);
  });

  it("fails on the MUI atoms the design system wraps, from their own module or the barrel, naming what to use", () => {
    const code = [
      'import Dialog from "@mui/material/Dialog";',
      'import Tooltip from "@mui/material/Tooltip";',
      'import { Tabs, Table as RawTable, type SnackbarProps } from "@mui/material";',
      'import Box, { Snackbar } from "@mui/material";',
    ].join("\n");
    const found = crossingsOf(code);
    expect(found).toHaveLength(5);
    expect(found[0]).toContain("BaseDialog");
    expect(found[1]).toContain("IconAction");
    expect(found.join("\n")).toContain("PanelTabs");
    expect(found.join("\n")).toContain("useSnackbar()");
  });

  it("allows the atoms the design system does not wrap, every tier of it, src/lib, the catalogs and a sibling block", () => {
    const code = [
      'import Box from "@mui/material/Box";',
      'import Chip from "@mui/material/Chip";',
      'import DialogContentText from "@mui/material/DialogContentText";',
      'import { Stack, Typography, type Theme } from "@mui/material";',
      'import { BaseDialog } from "../../../design-system/components/dialogs";',
      'import { DataTable } from "../../../design-system/patterns/tables";',
      'import { seriesColor } from "../../../design-system/theme";',
      'import { fileSlug } from "../../../lib/download";',
      'import { useTranslation } from "react-i18next";',
      'import { OtherBlock } from "../OtherBlock";',
      'import { apiaryOf } from "../../../lib/apiary";',
    ].join("\n");
    expect(crossingsOf(code)).toEqual([]);
  });

  it.each(files)("%s stays inside the boundary", (file, globKey) => {
    expect(crossingsOf(sources[globKey], file)).toEqual([]);
  });
});
