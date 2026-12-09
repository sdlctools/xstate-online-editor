# Charts — `src/design-system/components/charts/`

Figures drawn, in plain SVG (no chart library): the theme's colours, a fixed
left-to-right reading. Import from `components/charts`.

Gallery: `/dev/design/charts`.

Rules every chart here keeps:

- **Colours from the theme**: a series is drawn in `seriesColor(theme, slot)`
  (`palette.series`, eight hues at 3:1 on every surface — `theming-and-languages.md`),
  anything else in `paletteVar(theme, "…")`, both from `design-system/theme`.
  Pass the same slot for the same thing in every chart, so it keeps its colour.
- **In `style`, not in presentation attributes**: under the app's theme those
  colours are CSS variables, and a `var()` resolves in an SVG's `style`
  (`style={{ fill, stroke }}`) but not reliably in `fill="…"` / `stroke="…"`.
- **Left to right in every language** (`dir="ltr"` on the plot): a series reads
  in its order. Words around it (a legend, a name) keep `dir="auto"`.
- **Never only drawn**: each chart is an image named by a required `label`, and
  what the drawing says is also said in words or numbers — a description, a
  direction, a data table, figures as text.

## SeriesChart

- **Purpose** — how a figure grew, value after value: a line over a shaded
  area, zero at the bottom and the largest value's dashed gridline and figure
  at the top. The last value is marked with its figure (and `endLabel`); the
  largest is marked too when it came earlier (`peakLabel`, e.g. before the
  figure was cut back). Each point's figure is its tooltip (`pointTitle`). The
  plot stretches to its box's width; the marks are HTML over it, so they never
  stretch.
- **Props** — `values`, `label` (required: the image's name),
  `description?` (its accessible description: what it shows in words),
  `formatValue?`, `pointTitle?(index, value)`, `peakLabel?`, `endLabel?`,
  `slot?` (a series colour; absent, the primary), `height?` (default 160),
  `testId`; the parts are `-line`, `-point`, `-end`, `-end-label`, `-peak`.
- **Accessibility** — one `role="img"` named by `label` and described by
  `description`; the figures drawn are hidden from a screen reader (the
  description says them). Left to right under RTL (`dir="ltr"`, logical
  insets), as a series reads in its order.
- **Direction** — each part of a tag ("busiest · 4.4K") is its own `<bdi>`, so a Hebrew word beside a figure,
  and the direction marks Hebrew's `Intl` puts in a figure, keep their order.
- **Variations** — steady growth; a peak before the end in a series colour;
  Hebrew words; one value; none.

## Sparkline

- **Purpose** — the shape of a recent stretch beside a headline figure: a small
  line over a faint area, no axes and no figures. Zero sits at the bottom. Its
  root is a block `span`, so a tile that is a button may hold one (`StatTile`).
- **Props** — `values`, `label` (required: the image's name),
  `directionLabels: { rise, fall, flat }` (required: the words its direction
  is said in), `direction?` (the caller's reading — a change against the
  window before; absent, the last value against the first: `trendDirection`),
  `tone?` (`good` success, `bad` error, `neutral` primary; default
  `neutral`), `height?` (default 48), `testId`; the part is `-line`, and the
  root carries `data-direction`.
- **Accessibility** — one `role="img"` named by `label` and **described by its
  direction** in the caller's words ("Rising"), so the shape is not given by
  colour or sight alone; no values, no description. Left to right under RTL.
- Also exports `trendDirection(values)` and `directionOfChange(change)` (pure).
- **Variations** — neutral; good tone; bad tone, falling; Hebrew words; all
  zero (flat); none.

## StackedChart

- **Purpose** — several series stacked over one axis: areas (a flow over time)
  or a column per slot (counts), each series in its slot's colour, with a
  legend, the largest total at the top, the first and last axis labels under
  it, and markers along the axis (a release). A slot's tooltip lists every
  series' value there.
- **Props** — `axis`, `series` (`{ id, label, values, slot }`), `variant?`
  (`area` | `bars`, default `area`), `markers?` (`{ index, title }`), `label`
  (required: the image's name and the table's caption), `axisLabel`
  (required: the data table's first column, "Day"), `description?`,
  `formatValue?`, `height?` (default 220), `testId`; the parts are `-legend`,
  `-legend-<id>`, `-series-<id>`, `-max`, `-slot`, `-marker`, `-table`.
- **Accessibility** — the plot is one `role="img"` named by `label` and
  described by `description`; the **legend** is a list a screen reader reads
  (the swatches hidden); and **every figure is in a data table** out of sight
  (`visuallyHidden`): its caption the `label`, a column per series headed by
  its name, a row per axis slot headed by the slot (and its markers' titles),
  each cell `formatValue` of the value. Left to right under RTL.
- **Variations** — areas; bars with markers and a description; one series
  with a Hebrew legend; none.

## ShareBars

- **Purpose** — a whole split into shares: per share its name, value and
  percentage as text, and a bar as long as its share, in a series slot's
  colour or the primary.
- **Props** — `items` (`{ id, label, value, percent, slot? }`), `label`
  (required: the list's name), `formatValue?`, `testId`; the parts are
  `-row-<id>`, `-bar-<id>`.
- **Accessibility** — a list named by `label`; every figure is text, the bars
  are decoration (`aria-hidden`), clamped to 0–100 %.
- **Direction** — each figure is its own `<bdi>`, so the direction marks Hebrew's `Intl` puts in a formatted figure
  stay inside it.
- **Variations** — shares in series colours (a Hebrew name among them); plain;
  empty.
