# Content patterns — `src/design-system/patterns/content/`

Text from outside the app, drawn: Markdown to read and to write, Mermaid diagrams, and a document's "On this page"
sections. They compose the base Content kit (`components/content`: `CodeBlock`, `InlineCode`, `ProseTable`) with
tabs, fields and toolbars. Import from `patterns/content`.

Gallery: `/dev/design/patterns/content` (the base Content kit is at `/dev/design/content`).

**Bundles.** `react-markdown` and `remark-gfm` are imported by `MarkdownText` only, and `mermaid` only by a dynamic
`import()` on the first diagram drawn (`MermaidDiagram/drawMermaid.ts`), so none of them reaches the entry chunk: a
screen that shows Markdown carries them in its own lazy chunk, and mermaid is always chunks of its own, fetched when a
diagram is first on screen. After `yarn build`, `grep -l mermaid dist/assets/*.js` lists none of `index-*.js`.

## MarkdownText

- **Purpose** — Markdown drawn in the design system, synchronously: `react-markdown` with GitHub's tables and task
  lists (`remark-gfm`), every element mapped by `markdownComponents` — headings one level down (the page's title is its
  `h1`), body text, lists, quotes, rules, the Content kit's `CodeBlock` (with the fence's language) / `InlineCode` /
  `ProseTable`. **Nothing in the text runs**: raw HTML is dropped (`skipHtml`, no `rehype-raw`), JSX and expressions
  are text, and a link whose scheme is not `http(s):` or `mailto:` is drawn as its words (`isSafeHref`, which also
  refuses `//host`). The text's direction follows its first letters (`dir="auto"`); code reads left to right.
- **Links** — an address starting with `/` goes through `internalLink` (the screen passes react-router's `Link`); a
  web link opens **in the same tab** unless `newTabLabel` is given — then it opens a new tab (`rel="noopener
  noreferrer"`) and says so after its words, read but not seen ("(opens in a new tab)").
- **Props** — `markdown`, `headingOffset?` (default 1), `internalLink?`, `newTabLabel?`, `taskLabels?: { done, open }`
  (what a screen reader hears for a task's box), `diagramLabels?` (a fenced `mermaid` block is drawn by
  `MermaidDiagram`; absent, it stays code), `codeLabel?` / `tableLabel?` (the names of a code block / table while it
  scrolls; absent, it wraps), `dense?` (body2, for a conversation's messages), `htmlAsText?` (raw HTML shown as its
  text — Markdown stored as text, where `<KEY>` is a word), `testId` (parts: `<testId>-code`, `-table`, `-diagram`).
- **`markdownComponents(options)`** — the map itself (the same options, `testId` a prefix), for an MDX page
  (`<Content components={markdownComponents({ headingOffset: 0, internalLink: RouterLink })} />`).
- **Variations** — a document; web links in a new tab; a long code line scrolling or wrapping; a drawn diagram; dense;
  Hebrew; unsafe content; `htmlAsText`.

## MarkdownField

- **Purpose** — Markdown to write, with a preview: a `PanelTabs` pair (Write / Preview, each panel named by its tab)
  over one area. Write is a `TextInputField` (`multiline`, `rows`, `monospace`, `dir="auto"`); Preview is
  `MarkdownText` of the same text, or `labels.nothing` while it is blank. The text is the host's; switching tabs keeps
  it.
- **Props** — `label` (**required**: the box's), `value`, `onChange`, `labels: { write, preview, nothing, tabs }`,
  `helperText?`, `actions?` (beside the tabs, at the inline end), `rows?` (default 12; the box grows to twice that),
  `disabled?`, and the preview's `internalLink?`, `newTabLabel?`, `taskLabels?`, `diagramLabels?`, `codeLabel?`,
  `tableLabel?`; `testId` (the box `-input`, the tabs `-tabs`, the drawn text `-preview`).
- **Variations** — with an action and a caption; empty; Hebrew; disabled.
- Written in the monospace face, the box is not spell-checked (`TextInputField`'s `monospace`).

## MermaidDiagram

- **Purpose** — a Mermaid diagram drawn to SVG, `mermaid` loaded on first use. Its source is text from outside the
  app, so it renders in **strict** mode with HTML labels off and no error diagram in the page; mermaid sanitizes the
  SVG. Its theme follows the page's light or dark scheme (and the page's font); it never mirrors (`dir="ltr"`). It is
  a named image (`accTitle` from its source, else `labels.diagram`), its source a click away in a `details`. Until
  drawn, the source shows as a `CodeBlock` (the text fallback, `data-state="plain"`); a source that does not parse
  shows a warning (`InlineAlert`, role `alert`, mermaid's message as its detail) and the source
  (`data-state="error"`).
- **One at a time** — `mermaid.initialize` is global, so every draw goes through one queue (`drawMermaid`) and
  initializes with its own scheme just before it renders: a light and a dark diagram on one page (the gallery beside
  the app) cannot take each other's colours.
- **Props** — `source`, `labels: { diagram, source, error }`, `testId` (`data-state`: `plain`, `rendered`, `error`;
  the SVG `-svg`, the source `-source`, the warning `-error`).
- **Variations** — a flowchart; named by its `accTitle`; a source that does not parse; Hebrew words.

## DocumentSections

- **Purpose** — a document's "On this page": its `h2`s, each a collapsible group of its `h3`s, read from the rendered
  document (`containerRef`, re-read while it mounts), each heading given a unique slug id (`sectionTree.ts`). A row
  scrolls its heading into view and moves the focus to it; the section in view is kept selected
  (`aria-current="location"`, an `IntersectionObserver`) and its group opened. With reduced motion the scroll jumps
  and the groups open without sliding. Wide, a persistent drawer at the inline end, sticky beside the document;
  `compact`, a temporary drawer over the page (carrying the page's `dir`), closed once a section is picked. The close
  button and the chevrons are `IconAction`s.
- **Props** — `containerRef`, `documentKey` (a new document re-reads), `open`, `onOpenChange`, `onCountChange?` (the
  screen shows its toggle only when there are sections), `compact`, `labels: { title, sections, close, expand(name),
  collapse(name) }`, `testId` (the drawer's id, the toggle's `aria-controls`; rows `<testId>-section-<id>`, chevrons
  `-toggle-<id>`, close `-close`).
- **Helpers** — `slugifyHeading`, `assignHeadingIds`, `buildDocumentSections`.
- **Variations** — beside the document; compact, opened from a button.
