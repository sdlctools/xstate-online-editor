import { SERIES_KEYS } from "../../../design-system/themes";

/*
  **The theme editor's sections** (ported from chessapp) — the tabs down its
  left, and every field of each: which token it edits (a path into the
  `ThemeDefinition`), how, and in what words. Data, so the form, the contrast
  badges and "jump to the token" all read one list; every token of a theme is
  on it once (`sections.test.ts` holds it to that).
*/

/** Where the preview on the right looks: the app's UI, or the charts the series colours draw. */
export type PreviewKind = "ui" | "charts";

/** A choice of a select: its value (`null` for "MUI's own", the token left out) and its words. */
type Choice = { value: string | number | null; label: string };

export type FieldSpec = { path: string; label: string; help?: string } & (
  | { kind: "color"; optional?: boolean }
  | { kind: "number"; min: number; max: number; step: number; unit?: string }
  | { kind: "text"; placeholder?: string }
  | { kind: "length"; optional?: boolean; placeholder?: string }
  | { kind: "select"; choices: readonly Choice[] }
);

/** A group of fields under one heading. */
type GroupSpec = { title: string; description?: string; fields: readonly FieldSpec[] };

export type SectionSpec = {
  id: string;
  title: string;
  preview: PreviewKind;
  /** The scheme the preview switches to when the section opens. */
  scheme?: "light" | "dark";
  groups: readonly GroupSpec[];
};

const STATUS_COLOURS = ["secondary", "error", "warning", "info", "success"] as const;
const TITLE = (word: string) => word[0].toUpperCase() + word.slice(1);

/** The hue each series slot holds in every theme (`themes/series.ts`). */
export const SERIES_HUES = ["blue", "orange", "aqua", "yellow", "magenta", "green", "violet", "red"] as const;

const palette = (scheme: "light" | "dark"): SectionSpec => ({
  id: `palette-${scheme}`,
  title: `Palette — ${scheme}`,
  preview: "ui",
  scheme,
  groups: [
    {
      title: "Colours",
      description: "Left to MUI's default, a colour shows MUI's value; setting it writes it into the theme.",
      fields: [
        { path: `${scheme}.primary.main`, label: "Primary", kind: "color" },
        ...STATUS_COLOURS.map((colour) => ({ path: `${scheme}.${colour}.main`, label: TITLE(colour), kind: "color" as const, optional: true })),
      ],
    },
    {
      title: "Surfaces",
      fields: [
        { path: `${scheme}.background.default`, label: "The page (background.default)", kind: "color" },
        { path: `${scheme}.background.paper`, label: "A card or panel (background.paper)", kind: "color" },
        { path: `${scheme}.background.sunken`, label: "The sunken sidebar rail (background.sunken)", kind: "color" },
        { path: `${scheme}.background.translucent`, label: "The header and footer, under their blur (background.translucent)", kind: "color" },
      ],
    },
    {
      title: "Text and lines",
      fields: [
        { path: `${scheme}.text.primary`, label: "Text", kind: "color" },
        { path: `${scheme}.text.secondary`, label: "Secondary text", kind: "color" },
        { path: `${scheme}.text.disabled`, label: "Disabled text", kind: "color", optional: true },
        { path: `${scheme}.divider`, label: "Divider", kind: "color" },
        { path: `${scheme}.controlBorder`, label: "A control's border (controlBorder)", kind: "color" },
      ],
    },
    {
      title: "Contrast threshold",
      fields: [
        {
          path: `${scheme}.contrastThreshold`,
          label: "Contrast threshold",
          help: "The ratio MUI picks a button's text colour by — keep it 4.5, WCAG's for text.",
          kind: "number",
          min: 3,
          max: 7,
          step: 0.5,
        },
      ],
    },
  ],
});

/** The eight chart colours of one scheme — each a graphic, at 3:1 on the page, the paper and the rail. */
const series = (scheme: "light" | "dark"): SectionSpec => ({
  id: `series-${scheme}`,
  title: `Chart series — ${scheme}`,
  preview: "charts",
  scheme,
  groups: [
    {
      title: "The eight series colours",
      description:
        "A chart's lines, bars and slices, slot by slot, in the same hue order in every theme. Each holds 3:1 on the page, the paper and the rail; a failing one is darkened (light) or lightened (dark), its hue kept.",
      fields: SERIES_KEYS.map((key, index) => ({
        path: `${scheme}.series.${key}`,
        label: `Series ${index + 1} — ${SERIES_HUES[index]} (${key})`,
        kind: "color" as const,
      })),
    },
  ],
});

const WEIGHTS: readonly Choice[] = [
  { value: null, label: "MUI's own" },
  ...[300, 400, 500, 600, 700, 800, 900].map((weight) => ({ value: weight, label: String(weight) })),
];

const heading = (variant: "h1" | "h2" | "h3", title: string): GroupSpec => ({
  title,
  fields: [
    { path: `typography.${variant}.fontSize`, label: "Size", help: "Pixels, or any CSS length — clamp(28px, 4vw, 42px).", kind: "length", optional: true },
    { path: `typography.${variant}.lineHeight`, label: "Line height", help: "A number (1.1), or a CSS length.", kind: "length", optional: true },
    { path: `typography.${variant}.letterSpacing`, label: "Letter spacing", help: "A CSS length (-0.02em).", kind: "length", optional: true },
    { path: `typography.${variant}.fontWeight`, label: "Weight", kind: "select", choices: WEIGHTS },
  ],
});

/** The editor's sections, in the order of its tabs. */
export const SECTIONS: readonly SectionSpec[] = [
  { id: "theme", title: "Theme", preview: "ui", groups: [] },
  palette("light"),
  palette("dark"),
  series("light"),
  series("dark"),
  {
    id: "typography",
    title: "Typography",
    preview: "ui",
    groups: [
      {
        title: "Font",
        fields: [
          { path: "typography.fontFamily", label: "Font family", help: "A CSS font stack, first choice first.", kind: "text", placeholder: "Roboto, sans-serif" },
          {
            path: "typography.fontFamilyMonospace",
            label: "Monospace font family",
            help: "Machine words — an id, a path, code. Empty: the app's own stack.",
            kind: "text",
            placeholder: "ui-monospace, Menlo, monospace",
          },
        ],
      },
      heading("h1", "Heading 1 — a screen's title"),
      heading("h2", "Heading 2"),
      heading("h3", "Heading 3"),
      {
        title: "Buttons",
        fields: [
          { path: "typography.button.fontWeight", label: "Weight", kind: "select", choices: WEIGHTS },
          {
            path: "typography.button.textTransform",
            label: "Case",
            kind: "select",
            choices: [
              { value: null, label: "MUI's own (upper case)" },
              { value: "none", label: "As written" },
              { value: "uppercase", label: "Upper case" },
              { value: "capitalize", label: "Capitalised" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "components",
    title: "Shape & components",
    preview: "ui",
    groups: [
      {
        title: "Shape",
        fields: [{ path: "shape.borderRadius", label: "Corner radius", help: "Cards, fields, menus.", kind: "number", min: 0, max: 24, step: 1, unit: "px" }],
      },
      {
        title: "Buttons",
        fields: [
          { path: "components.buttonRadius", label: "Button corner radius", kind: "number", min: 0, max: 24, step: 1, unit: "px" },
          {
            path: "components.outlinedButtonBorder",
            label: "Outlined button's border",
            kind: "select",
            choices: [{ value: null, label: "MUI's own (1 px)" }, ...[1, 2, 3].map((width) => ({ value: width, label: `${width} px` }))],
          },
        ],
      },
      {
        title: "The selected nav row",
        description: "The sidebar's row for the screen you are on.",
        fields: [
          { path: "components.selectedRow.radius", label: "Corner radius", kind: "number", min: 0, max: 24, step: 1, unit: "px" },
          { path: "components.selectedRow.rest", label: "Its primary tint", kind: "number", min: 0, max: 0.6, step: 0.02 },
          { path: "components.selectedRow.hover", label: "Its tint hovered", kind: "number", min: 0, max: 0.6, step: 0.02 },
          { path: "components.selectedRow.accent", label: "A bar along its start edge", kind: "number", min: 0, max: 6, step: 1, unit: "px" },
        ],
      },
      {
        title: "Links and chips",
        fields: [
          {
            path: "components.linkUnderline",
            label: "Links are underlined",
            kind: "select",
            choices: [
              { value: null, label: "MUI's own (always)" },
              { value: "always", label: "Always" },
              { value: "hover", label: "On hover" },
              { value: "none", label: "Never" },
            ],
          },
          { path: "components.chipFontWeight", label: "A chip's weight", kind: "select", choices: WEIGHTS },
        ],
      },
    ],
  },
  {
    id: "accessibility",
    title: "Accessibility",
    preview: "ui",
    groups: [
      {
        title: "The focus ring",
        description: "Drawn around whatever the keyboard is on — at 3:1 against every surface.",
        fields: [
          { path: "light.focusRing", label: "Its colour — light", kind: "color" },
          { path: "dark.focusRing", label: "Its colour — dark", kind: "color" },
          { path: "focusRingWidth", label: "Its width", kind: "number", min: 1, max: 6, step: 1, unit: "px" },
        ],
      },
    ],
  },
];

/** Every field of every section, with its section's id. */
export const FIELDS: readonly (FieldSpec & { section: string })[] = SECTIONS.flatMap((section) =>
  section.groups.flatMap((group) => group.fields.map((field) => ({ ...field, section: section.id }))),
);

/** The section whose field edits `token` — `undefined` for a token no field names. */
export const sectionOfToken = (token: string): string | undefined => FIELDS.find((field) => field.path === token)?.section;

/** A field's input id — how "jump to the token" finds it. */
export const fieldIdOf = (path: string): string => `theme-editor-field-${path.replaceAll(".", "-")}`;
