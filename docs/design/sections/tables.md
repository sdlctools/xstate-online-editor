# Tables — `src/design-system/components/tables/`

The parts every table would otherwise write for itself. A table is still
the screen's own `TableHead` / `TableBody`; these are its frame, its standard
cells and rows, its pager and its URL state. Import from `components/tables`.

Gallery: `/dev/design/tables` — each part, and a whole table composed of all
of them over `useTableUrlState` (its URL state shows in the address bar).

## The decisions it settles

The comparison ended on five open questions; each has one answer here.

| Question | Answer |
| --- | --- |
| Where select-all lives | **in the pick column's header** (`PickHeaderCell`), the Lobby's rule — covering the rows the filters leave, on every page |
| How row actions show | a prop: `RowActionsCell reveal="always" \| "hover"` |
| One page-size set | `TABLE_PAGE_SIZES` = **25 / 50 / 100 / 250**, default 50 |
| Number alignment | **end-aligned**, tabular figures, `dir="ltr"` (`NumberCell`, `SortHeaderCell align="end"`) |
| Date format | **`YYYY-MM-DD`**, the reader's day, `dir="ltr"` in a `<time>` (`DateCell`); a partial date (`1848.03`) as given |

## TableFrame

- **Purpose** — the one region that scrolls, both ways (`flex: 1; minHeight:
  0`), around a small table with a sticky header set in 600, never wrapping.
- **Props** — `children`, a name — **`ariaLabel` or `caption`, one of the
  two** (`TableName`; a caption is visible, under the rows) —
  `density?: "normal" | "dense"` (dense: body cells `py: 0.25`),
  `stickyHeader?` (default true), `busy?` (`aria-busy` while the rows are
  read), `after?` (inside the scroll region, after the table), `testId` (the
  region; the table is `-table`, a caption `-caption`).
- **Accessible** — the scroll region is a named `region` that takes the focus
  (`tabIndex={0}`, the theme's ring), so a table with nothing focusable in it
  still scrolls from the keyboard.
- **Variations** — normal, dense, not sticky, named by a caption, busy.

## SortHeaderCell

- **Purpose** — a sortable column's header: its label a `TableSortLabel`,
  `aria-sort` on the column in use.
- **Props** — `column`, `label`, `sort`, `direction`, `onSort(column)`,
  `align?: "start" | "end"`, `width?`, `testId` (the sort button);
  `children?` — under the sort button in the same cell, its
  column's filter (`DataTable`'s `column.filter`).
- **Variations** — start-aligned; end-aligned (the arrow stays on the inner
  side, so the label lines up with its numbers in either direction).

## PickHeaderCell / PickCell

- **Purpose** — the pick column: select-all in its header (ticked, some, none,
  off with nothing to pick), a checkbox per row whose click never reaches the
  row.
- **Props** — `PickHeaderCell`: `total`, `picked`, `onToggleAll`, `label`,
  `testId`, `state?` (: the caller's own tri-state, for a select-all
  whose coverage is not the pickable rows). `PickCell`: `checked`,
  `indeterminate?` (: some, not all, of what the row stands for), `onToggle`,
  `label` (the row's own name), `testId`.
- **Variations** — none / some (indeterminate) / all / nothing to pick; a
  row standing for more than itself, partly picked.

## RowActionsCell

- **Purpose** — a row's actions in a cell of their own; a click there never
  reaches the row.
- **Props** — `children` (`IconAction`s), `reveal?: "always" | "hover"`
  (hover: shown on the hovered or focused row, always on a device that cannot
  hover), `testId`.

## TablePager

- **Purpose** — the pagination pinned under the frame, with the one page-size
  set.
- **Props** — `count`, `page`, `rowsPerPage`, `onPageChange(page)`,
  `onRowsPerPageChange(rows)`, `labelRowsPerPage`, `labelDisplayedRows?`
  (absent: the theme's locale bundle words it, as MUI's arrows' names are),
  `pageSizes?` (absent: `TABLE_PAGE_SIZES`; one alone is a fixed page — no
  select, no "Rows per page", for a narrow panel), `testId`. Also
  exports `TABLE_PAGE_SIZES`, `DEFAULT_TABLE_PAGE_SIZE`.
- **Variations** — the locale's count words; the caller's; a fixed page.

## EmptyTableRow / LoadingTableRow

- **Purpose** — a table with nothing to show, or still reading: one row across
  every column, inside the table, the header kept.
- **Props** — `colSpan`, `children` (the words), `testId`. `LoadingTableRow`
  adds a spinner (`aria-hidden`) and `aria-busy`, its line a `status`.

## NumberCell / DateCell

- **Purpose** — a number (end-aligned, tabular, `dir="ltr"`) and a date (the
  one format) in a table.
- **Props** — `NumberCell`: `value`, `format?`, `empty?` (default an en dash),
  `secondary?`, `testId?`. `DateCell`: `value` (a `Date`, a timestamp, an ISO
  string or a partial date such as `1848` or `1848.03`), `empty?`, `testId?`. `tableDate(value)` is
  the pure formatter.

## useTableUrlState (+ `sortRows`)

- **Purpose** — a table's sort and paging in the URL: `?sort=`, `?dir=`,
  `?page=`, `?rows=`, written with **history replace**, keeping **only what
  differs from the default**.
- **Options** — `columns` (the whitelist `?sort=` is checked against),
  `defaultSort`, `firstDirection?(column)` (per-column first direction, and the
  default sort's own), `pageSizes?`, `defaultRowsPerPage?`, `count?` (clamps
  the page).
- **Returns** — `sort`, `direction`, `page`, `rowsPerPage`, `pageSizes`,
  `sortBy(column)` (a new column opens its own way; the same one turns),
  `setPage`, `setRowsPerPage`, `setParams(patch, { keepPage? })` (a filter;
  `null` removes a key; any change but a page turn starts at page 0),
  `pageOf(rows)`.
- **`sortRows(rows, column, direction, valueOf, tieBreak?)`** — **missing
  values last in either direction**, numbers numerically, text numeric-aware
  (`1.10` after `1.9`), ties by the caller's rule; stable, non-mutating.

## Later additions

- `TablePager` has one set of page sizes (25 / 50 / 100 / 250, 50 by default)
  for every table.
- `PickHeaderCell` and `PickCell` take the ids `DataTable`'s `picks` hands
  them (`selectAllTestId`, `pickTestId`).

## LabelChip

- **Purpose** — a label as a small filled chip, a line high,
  beside words: a player's title in a table ("GM"). Not a control — it does
  nothing when pressed and takes no focus.
- **Props** — `label` (the letters in view), `tone: "primary" | "secondary"
  | "success" | "warning" | "info" | "error" | "neutral"` (`neutral`: MUI's default chip, the text's colour on the
  hover grey — a status that is neither, "Archived"; `LabelChipTone` — the palette
  colours whose `contrastText` on `main` every theme measures,
  `themes/contrast.ts`), `name?` (what the letters stand for — read in their
  place, out of sight, and shown on hover: "Grandmaster"), `testId?`.
- **Accessible** — the letters are text, so the tone is never the only
  signal; with a `name` the letters are `aria-hidden` and the name is read.
- **Variations** (one demo each) — the seven tones beside names; no name;
  Hebrew (RTL).

## ResultMark

- **Purpose** — one result in a table, as a glyph: by default `W`, `D`, `L`,
  `*` for a match not finished, an en dash for no match — toned by its
  outcome (`success.main`, `error.main`, `text.secondary`; a win in bold),
  pinned `dir="ltr"`, every glyph in one box of the same width so a column of
  marks lines up. The glyph is text, so the tone is never the only signal.
  What the competition patterns (`StandingsTable`, `CrossTable`) draw every
  result with, so they cannot drift apart.
- **Its own notation** — a competition that writes results its own way passes
  each mark's `glyph`, toned by the outcome all the same: a chess app passes
  `1`, `½`, `0`; a Hebrew screen its own letters (`נ`, `ת`, `ה` — the
  defaults are English letters); a table of scores `3–1`.
- **Props** — `outcome: "win" | "draw" | "loss" | "unfinished" | "none"`
  (`ResultOutcome`), `label` (**required** — the mark's words, everything the
  glyph leaves out: "Round 3, against Northside Rovers: win"), `legend?` (a
  legend's entry: the glyph, then its words in view — "* = unfinished
  match"), `glyph?` (text in place of the outcome's glyph), `testId?`.
  `RESULT_GLYPHS` is the default glyph of each outcome.
- **Accessible** — the glyph is `aria-hidden` and the `label` is read in its
  place, out of sight (`visuallyHidden`, positioned against the mark so it
  scrolls with its table): a cell of marks is named by their words. Put a
  space between two marks in one cell — it is what keeps their words apart.
- **Variations** (one demo each) — the five outcomes; several in one cell; a
  legend's entries; a caller's own glyphs (scores); a competition's own
  notation (`1` / `½` / `0`); Hebrew letters as glyphs (RTL); a Hebrew legend.

## Flag

- **Purpose** — a country's flag, 4:3 and one text line high, inline beside
  words: a competitor's country in a table. The `flag-icons` package's SVGs
  (MIT), the same on every system — an emoji flag is two letters on Windows —
  and the parts of the United Kingdom have their own.
- **One file per flag** — `flagUrls.ts` globs
  `/node_modules/flag-icons/flags/4x3/*.svg` with `?url&no-inline`: each
  entry is a URL string and each flag its own hashed file in `dist/assets/`,
  fetched only when a flag shows. Nothing is inlined into a script; the map
  of ~270 URLs is all a page carries until then. (The dev server serves a
  `?url` import from inside the workspace only; `vite.config.ts` also allows
  the real path of `node_modules`, for a git worktree whose `node_modules` is
  a link to another checkout's.)
- **Props** — `code` (the flag's code as `flag-icons` names it: an ISO 3166
  region, `"de"`, or a part of one, `"gb-eng"`; case does not matter),
  `label` (**required** — the country's name: the image's text alternative
  and its title on hover), `fallback?` (what shows for a code with no flag),
  `testId?`. A code of the app's own (a federation's three letters) becomes
  an ISO code in the app, not here.
- **Accessible** — an `img` read by the country's name; a ring in the
  theme's divider keeps a white flag's edge on a white page.
- **Variations** (one demo each) — beside names (the UK's parts too); a code
  with no flag; a larger line; Hebrew (RTL).

