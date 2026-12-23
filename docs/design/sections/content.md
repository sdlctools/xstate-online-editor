# Content — `src/design-system/components/content/`

Code shown as text (Runtime v2's Context and Snapshot tabs). Import from `components/content`.

A scrolling part (`CodeBlock`) becomes a **named region in the tab order only while it overflows**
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
  `-caption`), `shrinks?` (in a flex column: no taller than the room left, longer code scrolling inside, both its scroll
  bars in sight, a named region while it does: the Context tab's JSON).
- **Variations** — a few lines; with its language and a caption; a long line that scrolls (a region Tab reaches);
  wrapped; held to the room it has; under a Hebrew caption.
- No copy button: none of the four copies it was taken from had one. Add it as an optional `copyLabel` (an
  `IconAction`) when a screen wants it.
