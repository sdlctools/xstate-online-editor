# Content — `src/design-system/components/content/`

The article kit: code, a table and an image in prose — what a blog's or a docs page's Markdown becomes, and what a
screen writes by hand around it. Before this section every app copied the same four pieces into its blog or docs
screen; the `MarkdownText` pattern (`patterns/content`) draws its Markdown with them. Import from
`components/content`.

Gallery: `/dev/design/content` (the Content *patterns* are at `/dev/design/patterns/content`).

A scrolling part (`CodeBlock`, `ProseTable`) becomes a **named region in the tab order only while it overflows**
(`inlineOverflow.ts`: measured on mount and on resize), so a reader without a mouse can scroll it, and a part that
fits is no extra keyboard stop. Its name is therefore required — unless it is told to `wrap`, when nothing scrolls.

## CodeBlock

- **Purpose** — a block of code: always left to right (`dir="ltr"` on the code, so it never mirrors under Hebrew),
  the theme's monospace face (`monospaceOf`), on an `action.hover` tint in `text.primary`. Long lines scroll sideways;
  `wrap` wraps them instead.
- **Props** — `children` (the code: a string, or a `<code>` element as Markdown's `pre > code` gives it), `language?`
  (shown above the code in small monospace letters), `caption?` (a `figcaption` under it; the block is then a
  `figure` named by it), `wrap?` (default `false`), `label` (**required unless `wrap`**: the region's name while it
  scrolls — "Code", "Example: bash"), `testId` (the `pre` is `<testId>-code`, the language `-language`, the caption
  `-caption`).
- **Variations** — a few lines; with its language and a caption; a long line that scrolls (a region Tab reaches);
  wrapped; under a Hebrew caption.
- No copy button: none of the four copies it was taken from had one. Add it as an optional `copyLabel` (an
  `IconAction`) when a screen wants it.

## InlineCode

- **Purpose** — code in a line of prose (a prop's name, a value, a command): monospace on a light tint, left to right
  and `unicode-bidi: isolate`, so it reads the same inside a Hebrew sentence. `text.primary`, since a paragraph's
  secondary grey on the tint falls short of 4.5:1. A long token wraps (`overflow-wrap: anywhere`).
- **Props** — `children`, `testId?`.
- **Variations** — in prose; inside a Hebrew sentence; a long path that wraps.

## ProseTable

- **Purpose** — a table in an article (a comparison, a reference): `body2` in `text.secondary`, the header row 600 in
  `text.primary` over a two-pixel rule, a rule under every row, cells at the start and on top. A column's Markdown
  alignment (`| ---: |`) arrives as the cell's own `style` and wins. Wider than its column, it scrolls sideways inside
  its frame; `wrap` makes its cells wrap (even mid-word) to fit instead. Not a data table: for records use
  `TableFrame` or the `DataTable` pattern.
- **Props** — `children` (its `thead` / `tbody`), `caption?` (the table's own `caption`, its name), `wrap?` (default
  `false`), `label` (**required unless `wrap`**: the frame's name while it scrolls), `testId` (the table is
  `<testId>-table`, the caption `-caption`).
- **Variations** — small; with a caption; wide, scrolling; wrapped; Hebrew cells.

## Figure

- **Purpose** — an image and its caption: a `figure` of a lazily loaded image and a `figcaption` under it, as wide as
  `width` of the column, no taller than `maxHeight`, at the start, middle or end of its line (logical sides, so they
  mirror), whole or cropped, rounded, bordered or shadowed.
- **Props** — `src`, `alt` (**required**; `""` for a decorative image), `caption?`, `width?`, `maxHeight?`, `align?:
  "start" | "center" | "end"` (default `center`), `fit?: "contain" | "cover"` (default `contain`), `rounded?`,
  `border?`, `shadow?`, `fullSize?: { label }` (the image becomes a link to itself, in the same tab, named by
  `label`), `testId` (the image `<testId>-image`, the caption `-caption`, the link `-link`).
- **Variations** — the whole column with a caption; 60 % at the start, rounded and bordered; at the end with a
  shadow; kept whole or cropped under a `maxHeight`; a full-size link; a Hebrew caption.
- Markdown's own `![alt](src)` stays an inline `img` (it sits inside a paragraph, where a `figure` may not); a screen
  that wants a captioned image uses `Figure`.
