# Surfaces — `src/design-system/components/surfaces/`

Non-interactive containers: what a screen's parts sit in. A panel and its titled parts, a framed preview with a bar
under it, a picture shown whole, and a workspace's columns. None of them is a control — what is inside brings its own
names; a container is a landmark or a group only when it is given a name. Import from `components/surfaces`.

Gallery: `/dev/design/surfaces`.

## Panel

- **Purpose** — an outlined paper holding a column of parts (a title, then a form, the facts, the buttons), laid
  with its own gap so a part needs no margin. A workspace's side column is a stack of them; `compact`, the small
  boxes in a bar under a preview (Zoom, Position); `comfortable`, a settings tab's body.
- **Props** — `title?` (`standard` / `comfortable`: a heading, `subtitle2` / `h3` in look; `compact`: the box's
  label, `body2` 600, not a heading), `headingLevel?: 2 | 3 | 4` (the title's level; default 2), `density?: "compact"
  | "standard" | "comfortable"` (12 × 8 px in and 12 px apart / 16 px / 24 px; default `standard`), `ariaLabel?` (a
  `group` named by it, when the title is short for what the panel holds; the title is then not read), `children`,
  `testId` (the title `<testId>-title`).
- **Variations** — a side column (titled over a form, untitled over the facts); its title an `h3` (Hebrew); compact,
  in a bar, one named as a group; comfortable, a settings tab's body.

## PanelSection

- **Purpose** — a titled part inside a panel: a heading in `subtitle2` 8 px over its contents, a column 12 px apart.
  A panel's own title is `Panel`'s `title`; this is a part of what it holds (a settings tab's "Colour profile" under
  its first line; a second set of facts under the first).
- **PanelSection or `SettingsSection`?** — `forms/SettingsSection` is a settings screen's group of fields: an
  overline heading over a divider, the group a named `section`, foldable, inside `SettingsFrame`'s one scrolling
  region with Save and Cancel. `PanelSection` is lighter — a heading and a column, no divider, no landmark, no fold —
  for a part of any panel (facts, a tool's options). A settings screen built on `SettingsFrame` uses
  `SettingsSection`; a part of a `Panel` uses `PanelSection`.
- **Props** — `title` (required), `level?: 2 | 3` (`2`, the default, in a panel with no title; `3` under a titled
  panel's `h2`), `children`, `testId` (the heading `<testId>-title`).
- **Variations** — a settings tab's part; facts in two parts under a titled panel (an `h3`, Hebrew).

## PreviewFrame

- **Purpose** — a preview, a canvas or an editor surface, framed: an outlined frame as tall as its column, the
  surface on its ground, and under it a bar — what is shown, the surface's own tools, its actions at the end. The bar
  is there only when it holds something.
- **Props** — `children` (the surface, or what stands in for it), `ground?: "paper" | "sunken" | "sheet"` (`sheet`:
  `common.white` in either scheme — a page as it prints), `inset?` (16 px around the surface), `centered?` (the
  surface in the middle of its ground, its children laid one over another; absent, it fills the frame, a column it
  grows into), `minHeight?`, `status?` (the bar's start, muted `body2`), `tools?` (after it), `actions?` (at the
  bar's end, `marginInlineStart: auto`), `bar?: "line" | "controls"` (`controls`: boxes of controls stretched to one
  height, 16 px apart, the bar a size container — `container-type: inline-size` — so its parts can lie by its own
  width), `testId` (the surface `<testId>-body`, the bar `<testId>-bar`).
- **Variations** — a page on the sunken ground with its size and Save SVG · Save PNG; a white sheet with tools of its
  own (a Hebrew status); nothing in it yet (an empty state, no bar); a surface that fills the frame over a bar of
  controls.

## PicturePane

- **Purpose** — a picture shown whole at an aspect ratio: a card, the picture contained and centred over a
  transparency checkerboard drawn in the theme's own colours (so it follows dark mode and every theme), or plain on
  the paper; a way to change it under it.
- **Props** — `image?` (absent, the ground alone), `imageAlt` (required: what the picture shows, or `""` when the
  heading over it says it), `ratio?` (CSS `aspect-ratio`, default `"1 / 1"`), `checkerboard?` (default true),
  `footer?` (under the picture, in the card), `testId` (the ground `<testId>-ground`).
- **Variations** — a picture on the checkerboard; no picture yet; plain and 4 : 3, with a way to change it (Hebrew).

## WorkspaceColumns

- **Purpose** — a workspace's columns: the start (its settings), the main surface, the end (its result), each
  scrolling on its own, the main one taking what the side columns leave. For a screen whose work is one surface with
  tools around it (an editor, a preview with its options), usually a `PreviewFrame` in `main` and `Panel`s beside it.
- **Layouts** — `three` (default): under `lg` the side columns stack beside the main one; under `md` one column, the
  main one first. `two`: the start's and the end's parts share one column after the main one, the end at its foot
  (pushed down when there is room, sticky when the column scrolls); under `md` one column. In the document the start
  always comes first — the order a keyboard and a screen reader go by. Logical throughout, so it mirrors in RTL.
- **Height** — from `md` up the columns scroll inside the workspace's height: `height` (CSS) when given; absent, it
  fills its parent (a flex item from no height up in a flex column, or `100%` of a parent with a height). Without a
  height to fill it grows with its content and the page scrolls.
- **Props** — `start`, `main`, `end` (required in `three`, optional in `two`), `layout?: "three" | "two"`,
  `startWidth?` / `endWidth?` (px, `three`, default 320 each; under `lg` the stacked column is the wider),
  `sideWidth?` (px, `two`, default 360), `height?`, `minHeight?` (px, default 420), `labels?: { start?, main?, end?,
  side? }` (a named column is a `region` landmark; a named column that scrolls — `start` and `end` in `three`, `side`
  in `two` — is also a tab stop with the focus ring, so it can be scrolled from the keyboard), `testId` (`-start`,
  `-main`, `-end`, `-side`).
- **Variations** — three columns, the side ones named; two columns, the result held at the foot; narrower side
  columns.
