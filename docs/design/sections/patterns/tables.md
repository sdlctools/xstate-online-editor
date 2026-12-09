# Tables patterns — `src/design-system/patterns/tables/`

`DataTable` — a whole table built from the [Tables section's parts](../tables.md):
sort, picks, row actions, paging, filters — and the competition tables,
`StandingsTable`, `CrossTable` and `Bracket`. Import from `patterns/tables`. Where a
pattern belongs in the hierarchy: [`README.md`](../../README.md).

**Every table takes paging**: each table pattern — `DataTable`, `StandingsTable`, `CrossTable`
and any table pattern to come — takes the
optional `paging` prop, one shape for all (`TablePaging`,
`patterns/tables/paging.ts`: `{ page, rowsPerPage, onPageChange,
onRowsPerPageChange, labelRowsPerPage, labelDisplayedRows?, pageSizes? }`, controlled,
`rowsPerPage` one of `TABLE_PAGE_SIZES` — or of `pageSizes`, the sizes the pager offers instead; one size alone
hides the choice, as `TablePager` does). Absent, every row shows; present,
the rows are cut into pages and `TablePager` sits under the frame. The
patterns' conventions test fails a `…Table` pattern that does not declare it.

Gallery: `/dev/design/patterns/tables/DataTable`, `/dev/design/patterns/tables/StandingsTable`,
`/dev/design/patterns/tables/CrossTable`, `/dev/design/patterns/tables/Bracket`.

## DataTable

- **Purpose** — a whole multi-column table, every piece of state controlled:
  what a list screen would otherwise write from `TableContainer`
  up. It fills its parent's flex column (`flex: 1;
  minHeight: 0`): toolbar, filters, the one scrolling frame with a sticky
  header, the pager pinned under it.
- **Columns** — data, defined once outside the render (the table re-sorts
  only when the sorted column's `sortValue` changes):
  `DataTableColumn<R, C> = { id, header, sortable?, align?: "start" | "end",
  firstDirection?, width?, render(row), sortValue?(row), dir?: "ltr" | "auto",
  wrap?, cellTestId?(row), rowHeader? }` (`cellTestId`: a test id on the cell
  itself, for a screen whose tests name its cells; `rowHeader`: its
  cells the rows' headers, `th scope="row"` — a person's name in a list of people). `render` returns the cell's **content**; the cell (alignment,
  tabular figures for `end`, direction, one line unless `wrap`) is the
  table's.
- **Props** — `columns`, `rows` (every row the filters leave, all pages),
  `rowId`, `sort?: { column, direction }`, `onSort?(column, direction)` (the
  direction the click asks for: a new column's `firstDirection`, the same
  column turned), `sorted?` (the rows arrive in order; the table only pages),
  `tieBreak?`, `paging?: { page, rowsPerPage, onPageChange,
  onRowsPerPageChange, labelRowsPerPage, labelDisplayedRows?, pageSizes? }` (absent: every
  row, no pager), `picks?: { picked, onChange, selectAllLabel, pickLabel(row) }`,
  `rowActions?(row)` + `actionsLabel` (required with them),
  `onRowClick?(row)`, `rowLink?(row)` + `linkColumn?`, `rowNote?(row)` (a
  row that cannot fill its columns: its words in one cell across them, its
  pick and actions kept —), `groupEnd?(row, next)` (a bolder line
  under a row that closes a section —), `loading?` +
  `loadingLabel?`, `emptyLabel`, `noMatchLabel?` + `filtered?`, `filters?`,
  `toolbar?`, `density?`, `stickyHeader?`, a name — `ariaLabel` or `caption`
  (`TableName`, required) — a `hint` (**required with `onSort` or `picks`**,
 : how they are worked, "Sort by a column from its header button.
  Tick a row's box to pick it." — read with the table, the region's and the
  table's `aria-describedby`, out of sight; the app's words are
  `hints.table.*`) and `testId`. A column's `header` is required
  words (`VisibleLabel`).
- **Keyboard** — the sort headers are buttons, the picks
  checkboxes (each named by its row, select-all mixed when some are picked),
  a row's link a real link, its actions buttons, the pager's arrows buttons.
  A row with an `onRowClick` and no `rowLink` is a tab stop of its own, opened
  with Enter or Space (never from a key meant for its pick or an action). The
  table is `aria-busy` while `loading`.
- **Test ids** — `testId` (the root), `-frame` (its table `-frame-table`),
  `-sort-<column>`, `-select-all`, `-row-<id>`, `-pick-<id>`, `-link-<id>`,
  `-actions-<id>`, `-note-<id>`, `-loading`, `-empty`, `-no-match`, `-pager`,
  `-hint`.
- **Also exports** `firstDirectionOf(columns)` — the columns' first
  directions as `useTableUrlState`'s `firstDirection`.

### The decisions it settles

| Question | Answer |
| --- | --- |
| Who sorts | the table, by the column's `sortValue` through `sortRows` (missing values last either way) — unless the rows arrive `sorted` |
| Sort and paging state | the caller's: `useTableUrlState` (`onSort={(column) => table.sortBy(column)}`) or any other source (`onSort={(column, direction) => setSort(…)}`) |
| Select-all | in the pick column's header, over **every row the filters leave, on every page**; unticked, it removes just those rows and keeps picks the filters hide |
| Row actions | **always visible** (the decision) — `RowActionsCell reveal="always"`, a click there never reaching the row |
| Row click and row link | `onRowClick` for a click anywhere but the picks and actions; `rowLink` makes `linkColumn`'s content (default: the first column) a real link for the keyboard, a middle click and a new tab — and, with no `onRowClick`, a click anywhere on the row follows it |
| Empty states | one row under the kept header: `loading` → busy; no rows → `emptyLabel`, or `noMatchLabel` while `filtered` |
| A page past the last | shows the last |
| 10,000 rows | the only work over every row is the sort (memoised on the rows and the sort) and the picks' count (on the rows and the picks); a page is sliced, so a page turn renders one page and sorts nothing |

- **Variations** (one demo each) — sort and pages; picks, row actions, a row
  click and a toolbar; a filters slot with no match; sort and pages in the URL
  through `useTableUrlState`; a row link; loading; empty; no match; one row;
  a row's note; sections; dense; header not sticky; no paging; long cell text (one line and a
  sideways scroll, a wrapping column); Hebrew names (RTL); 10,000 rows.

## Later additions to `DataTable`

- **`tree`** — rows that are a tree, a file manager's details view: `depth(row)`
  sets the first cell in (`paddingInlineStart`, so it mirrors), `open(row)` is
  a branch's state (`undefined` for a leaf, which keeps the chevron's room),
  `onToggle`, `toggleLabel(row, open)` names the chevron (an `ExpandToggle`,
  `aria-expanded`, its click never the row's), `toggleTestId?`. The rows
  arrive walked (`lib/folderTreeRows.ts`) — pass `sorted`.
- `rowTestId(row)`, `linkTestId(row)` — a row's and its link's own ids.
- `rowLinkLabel(row)` — the row link's name, where the cell's words alone do
  not tell one row from another (a collection's White cell).
- `picks.selectAllTestId`, `picks.pickTestId(row)`.
- `picks.canPick(row)` — a row it turns down (a folder among a
  tree's items) has an empty pick cell and is left out of select-all and its
  count; absent, every row can be picked.
- `picks.pickOverride(row)` — a row whose pick is not just its own
  id's membership: the caller hands back the row's checked state
  (`indeterminate` while some of what it stands for is picked) and its
  toggle, and the table draws it instead of the set's — a folder row, whose
  pick covers its whole subtree. `undefined` for a row that keeps the
  ordinary pick.
- `picks.selectAll` — the caller's own select-all, its tri-state
  and its toggle, for a table where a pick covers more than the pickable rows
  (a closed folder's whole subtree is picked with it, unshown rows and all);
  absent, the header works from the pickable rows' ids alone.
- `rowLink` may answer `undefined` for a row with no destination (a folder).
- **An empty or no-match line is a table row** (`-empty`, `-no-match`): a
  test that counts rows skips it.

## A later addition to `DataTable`

- **`column.filter?: ReactNode`** — **a column's filter, above its cells**:
  drawn in the column's header under its label (and its sort button, through
  `SortHeaderCell`'s `children`), so a filter stands over what it filters,
  scrolls sideways with its column and sticks with the header. Header cells
  then align their labels to the top. The filtering stays the caller's (the
  rows arrive filtered, `filtered` for the no-match row). The Jobs queue's
  status and kind (`JobQueueTable`) are the first.

## LocalDataTable

- **Purpose** — a `DataTable` that **keeps its own sort and page**, for rows that arrive whole (a source's newest
  500) on a screen whose table state need not outlive it — a panel's table, a dialog's. The three ways to hold a
  table's state: `DataTable` alone (the caller's, fully controlled), `useTableUrlState` (in the URL — a list
  screen's), `LocalDataTable` / `useLocalTableState` (in the component). It also says when the rows came cut: a
  note under the table while `total` passes the rows given ("Showing the newest 500 of 812").
- **Props** — every `DataTable` prop but `sort` and `sorted`, plus `defaultSort?` (absent, the rows show as they
  come until a header is clicked), `localPaging?: { labelRowsPerPage, labelDisplayedRows?, pageSizes? }` (the
  pager's words and sizes — absent, every row shows; the pager appears only once the rows need more than one page
  of the first size; a new sort or size goes back to the first page), `paging?` (the table patterns' one shape: the
  caller's paging after all, winning over `localPaging`), `hint` (required: the sort is always on), `picks?`,
  `total?` + `truncatedLabel(shown, total)` (together or not at all), `fitContent?` (the frame takes its rows' height
  and scrolls sideways only — the page scrolls; absent, it fills its parent's flex column as `DataTable` does),
  `testId` (`DataTable`'s ids, and `-truncated`).
- **`useLocalTableState({ defaultSort?, rowCount, paging? })`** — the hook under it, for a host drawing its own
  table: `{ sort, onSort(column, direction), paging }`, `paging` `undefined` while one page holds every row; a page
  past the last shows the last.
- **Variations** — 80 rows with its own sort and pager; the source holding more (the note), fitting its rows;
  Hebrew words, unsorted at first; empty.
## StandingsTable

- **Purpose** — a league's or a tournament's standings, round by round: a
  row per competitor in rank order with the rank, the name, an optional
  rating, **one cell per round**, the points and the tie-break columns.
  Generic — a competitor is anything ranked by points (a club, a quiz team, a
  player); it knows no sport. The one frame scrolls both ways, so many rows
  scroll under a sticky header and many rounds sideways. It fills its
  parent's flex column (`flex: 1; minHeight: 0`).
- **A round's cell shows the result only** — `W`, `D`, `L` (or the caller's
  own glyphs: a chess app's `1` / `½` / `0`), toned by its outcome, `*` for
  an unfinished match, a dash for no match
  ([`ResultMark`](../tables.md#resultmark)). Who it was against is in the
  mark's `label`, read in the glyph's place.
- **Rows** — `StandingsRow = Competitor & { rounds }`: `Competitor = { id,
  rank, name, prefix?, suffix?, badge?, flag?, link?, rating?, points,
  tieBreaks? }` (a `prefix` is a few muted words before the name — "FC"; a
  `suffix` after it — where from; a `badge` is a `LabelChip` in the
  prefix's place, `{ label, tone, name? }` — a status read in full,
  "Defending champions"; a `flag` a [`Flag`](../tables.md#flag) in the
  suffix's place, `{ code, label, before? }`, the suffix its fallback —
  `before` sets it at the name's start instead, as a national team's country
  is; a `link`, a `LinkTarget`, makes the name a link, the chip and the flag
  outside it; `tieBreaks` the tie-break columns' values by column id), and
  `rounds` one entry per round, each **every result of that round** as
  `ResultEntry = { outcome, label, glyph?, link? }` (one, as a rule). A
  round with no match is the caller's own `none` entry, so its words say so;
  an entry left out is an empty cell. An entry's `link` makes its mark a link
  to its match, read by its `label`, a target of 24 px at least
  (`MIN_TARGET_PX`), the theme's ring on focus. The rows come ranked — the
  table orders nothing.
- **The tie-breaks are data** — `tieBreaks?: TieBreakColumn[]`, each `{ id,
  header, name?, format? }`: a caller adds or removes one (goal difference,
  the opponents' points, the wins) without changing the table.
- **Props** — `rows`, `rounds` (how many round columns), `labels: { rank,
  name, rating?, points, round(n) }` (`rank`, `rating` and `points` a
  `ColumnHeading = { header, name? }` — an abbreviation in view, its full
  `name` read in its place and shown on hover; no `rating` heading, no rating
  column; `round(n)` a round column's full name, its header the number
  alone), `tieBreaks?`, `formatPoints?` ("7.5"), `legend?: ResultEntry[]`
  (under the table, out of its scroll, while it has rows: "* = unfinished
  match"), `loading?` + `loadingLabel?`, `emptyLabel`, `density?`,
  `stickyHeader?`, `paging?` (a page of rows, the pager under the frame;
  each row keeps its own rank), a name — `ariaLabel` or `caption`
  (`TableName`, **required**) — and `testId`.
- **Accessible** — named by an `ariaLabel` or a `caption`; `aria-busy` while
  `loading`; the name is its **row's header** (`th scope="row"`) and every
  column has one; a result is read by its words and never told by its colour
  alone; the scrolling frame takes the keyboard focus (`TableFrame`), the
  table holding nothing else to focus. Names are `dir="auto"`, numbers and
  results `dir="ltr"`; the table mirrors under RTL.
- **Test ids** — `testId` (the root), `-frame` (its table `-frame-table`),
  `-row-<id>` (`-name`, `-points`, `-<tie-break id>`, `-badge`, `-flag`,
  `-link`), a round's cell `-round-<id>-<round>` (a result's link
  `-link-<index>`), `-loading`, `-empty`, `-legend`, `-pager`.
- **Variations** (one demo each) — every kind of cell with prefixes, cities,
  ratings and two tie-breaks; the bare table (no rating, no tie-breaks, no
  legend); loading; empty; one row; ninety-nine rows; ninety-nine rows paged;
  statuses as chips and countries as flags; names and results as links;
  thirty rounds (a sideways scroll); long names; Hebrew names under a caption
  (RTL); the header not sticky.

## CrossTable

- **Purpose** — a round robin's crosstable, a **separate component** from
  `StandingsTable`: a row **and** a column per competitor in rank order, the
  cell where two meet holding **every result between them** (one in a single
  round robin, two in a double — home and away), the diagonal blank; then the
  points and the tie-break columns. Generic, as `StandingsTable` is, and
  sharing its `Competitor`, `ResultEntry`, `TieBreakColumn` and
  `CompetitorLabels` (`patterns/tables/competitors.ts`) and its cells
  (`competitorCells.tsx`).
- **A cell shows the results only** — the same glyphs and tones as
  `StandingsTable`'s ([`ResultMark`](../tables.md#resultmark)), a space
  between two; the round and the opponent are in each mark's `label`. An
  unfinished competition is cells with fewer results than the rest.
- **Rows** — `CrossTableRow = Competitor & { results }`: `results` every
  result against another competitor, by that competitor's `id`, in order. A
  pair with no match yet is an empty cell, or the caller's own `none` entry.
  A competitor's column is headed by its **rank**, as a printed crosstable's
  is, and read by its name. The columns follow the rows' order.
- **Props** — `rows`, `labels: { rank, name, rating?, points }`,
  `tieBreaks?`, `formatPoints?`, `legend?`, `loading?` + `loadingLabel?`
  (while loading there are no competitors' columns), `emptyLabel`,
  `density?`, `stickyHeader?`, `paging?` (the rows are paged, every
  competitor keeps its column), a name — `ariaLabel` or `caption`
  (`TableName`, **required**) — and `testId`.
- **Accessible** — as `StandingsTable`; the rows' and the columns' headers
  are real ones (`th` with `scope="row"` / `scope="col"`), so a screen reader
  names **both** competitors of a cell.
- **Test ids** — `testId` (the root), `-frame` (its table `-frame-table`),
  `-row-<id>` (`-name`, `-points`, `-<tie-break id>`), a competitor's column
  `-column-<id>`, the cell of a row against a column
  `-cell-<row id>-<column id>` (the diagonal's too), `-loading`, `-empty`,
  `-legend`, `-pager`.
- **Variations** (one demo each) — a double round robin; a single one; an
  unfinished double one; the bare table; loading; empty; long names; Hebrew
  names under a caption (RTL); thirty clubs paged; dense with the header not
  sticky.

## Bracket

- **Purpose** — a knockout's bracket: a **column per round**, left to right,
  each a list of its matches; a match a box of two lines — a side's name (a
  muted `prefix` before it), its score and a muted `detail` after it (a
  shoot-out, "(4 p)"; the legs, "(2–1, 1–1)") — the side that went through
  **bold and marked** with a bar at its start (`borderInlineStart`, so it
  mirrors). The columns stretch to one height and space their matches
  evenly, so a later round's match sits between the two that fed it — the
  caller sends each round **in bracket order**. Generic — a competitor is
  anything with a score; it knows no sport. A double elimination is two of
  them, one per bracket.
- **Data** — `BracketRound = { id, title, matches }`, `BracketMatch = { id,
  sides: [BracketSide, BracketSide], label, caption?, legs? }` (`caption`: a
  few muted words over the box — "Match for third place" — said in `label`
  too; `legs`: `BracketLeg = { id, label, name, link }`, a row of links
  under the lines — a two-legged tie's legs, a match's games or sets),
  `BracketSide = { id, name, prefix?, badge?, flag?, score, detail?,
  winner?, link? }` (`badge` and `flag` as a `Competitor`'s; `link` makes
  the name a link). The scores are written by the caller ("3", "2½");
  `label` is the match in words ("Northside Rovers 3, Harbour United 1:
  Northside Rovers go through").
- **Props** — `rounds`, `ariaLabel` (**required**), `emptyLabel`,
  `loading?` + `loadingLabel?`, `density?`, `legsLabel?` (the name of a
  match's list of legs — "Legs"; give it wherever a match has `legs`),
  `testId`.
- **Accessible** — a named `region` that takes the keyboard focus and
  scrolls sideways (a bracket is two-dimensional: WCAG 1.4.10 allows it), its
  ring the theme's; each round a `list` named by its title (`aria-labelledby`
  — no heading, so a page's outline is its own); each match a list item read
  by its `label` in place of its two lines, which are `aria-hidden` — so who
  went through is said in words, never told by the weight or the bar alone.
  **Links**: a side with a `link` hides all of its line but the name's link,
  which is read after the label; a match's `legs` are a list named
  `legsLabel`, each link read by its `name` (its visible `label` is a few
  characters), at least 24 px, the theme's focus ring. `aria-busy` and a
  `status` while `loading`. Names `dir="auto"`, scores `dir="ltr"`; the
  columns run right to left under RTL.
- **Test ids** — `testId` (the region), `-round-<id>` (`-title`),
  `-match-<id>` (`-caption`), a side's line `-match-<id>-<side id>`
  (`data-winner`; its name's link `-link`), the legs `-match-<id>-legs` (a
  leg's link `-legs-<leg id>`), `-loading`, `-empty`.
- **Variations** (one demo each) — a knockout of eight with a shoot-out;
  two-legged ties with their legs; a final round with a captioned match for
  third place; unfinished (a level final); loading; empty; long names; Hebrew
  names (RTL); dense; half points as the score; linked (each name, each
  match's legs).

