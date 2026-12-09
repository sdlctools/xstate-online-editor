# Lists — `src/design-system/components/lists/`

Rows of saved things and pickers. Import from `components/lists`.

Gallery: `/dev/design/lists`.

## RecordRow

- **Purpose** — a saved record in a list: the name (`dir="auto"`) over a
  caption and an optional italic description, then Open (contained), the
  record's other actions and its pick, over a bottom divider.
- **Props** — `name`, `caption?`, `description?`, `primaryAction?: { label,
  onClick? | link? }`, `actions?`, `pick?: { checked, onToggle, label }`,
  `testId` (`-name`, `-open`, `-pick`).
- **Variations** — full; name and caption only; Open as a link, no pick.

## FolderRow

- **Purpose** — a folder in a list: one button over the icon, the name and the
  count (a drill-in or a real link), and the folder's actions at the row's end
  **outside** the button (MUI's `secondaryAction` role), laid out in flow so
  any number fit.
- **Props** — `name`, `count?`, `onOpen?`, `link?`, `icon?`, `actions?`,
  `testId` (`-open`, `-actions`).
- **Variations** — four actions; a link with its own icon and no actions.

## PickerList

- **Purpose** — pick one from a list: dense rows, the chosen one selected and
  `aria-current`, a tree's depth as an indent from the inline start (`2 +
  depth × 2.5`), icons with a logical gap; optionally framed and scrolling. Or several (`multiple`): each row a
  label around its tick box — one tab stop, a click anywhere on it ticking it.
- **Props** — `items: { id: string | null, label, depth?, icon?, image?, caption?, disabled?
  }[]` (`null` is the "none" row; `image`, a picture in a round avatar, hidden from a screen reader; `caption`, a
  line under the words), `value: string | null | undefined` and `onChange(id)` — or, with `multiple`,
  `value: string[]` and `onChange?(ids)` — `readOnly?` (the picks read back: the picked rows only, a plain list,
  nothing to pick or tab to), `ariaLabel`, `maxHeight?`, `testId` (rows `<testId>-<id>` on the row's own box in
  every mode — the button, the label, the plain row; the none row `-none`).
- **Not ported** — dimming the rows not picked (`opacity` on live text fails AA contrast); `readOnly` shows the
  picked rows instead.
- **Variations** — a folder tree; framed and scrolling with a row disabled; several at once with pictures and dates;
  read only, the picks read back.

## KeyValueList

- **Purpose** — named values as a description list (`dl`): a term and its
  value per row, a value's direction its own.
- **Props** — `rows` (`{ id, label, caption?, action?, value, dir? }`: `caption`, a line under the name; `action`, a
  small action beside it, an `IconAction`), `ariaLabel?`, `dense?` (opt-in: the rows set close, lines 1.45 high, the
  values never wrapping — a few facts in a bar's box, as tall as the controls beside them), `testId`.
- **Variations** — a few facts, a long value wrapping; dense, in a bar's box; a reader's words (Hebrew values);
  settings read back, a line under a name and an action beside one.

## ExpandableRow

- **Purpose** — an item that opens in place (MUI's `Accordion`, controlled): a plate with an accent along its start
  edge, an optional badge in a circle (the item's number), the title with its chips, a one-line preview cut with an
  ellipsis and a compact state at the end; the item's full view opens under it. The plate is one button
  (`aria-expanded`, `aria-controls` the region) inside a heading. A list of them is a stack of separate plates, not
  a joined accordion.
- **Props** — `title` (required: the button's name), `badge?`, `meta?` (beside the title; not interactive),
  `preview?` (`dir="auto"`), `trailing?` (hidden on narrow windows), `tone?: "neutral" | "info" | "success" |
  "warning" | "error"` (the accent; default `neutral`; never the only signal — say it in `meta`), `expanded`,
  `onChange(expanded)`, `headingLevel?: 2 | 3 | 4` (default 3), `children`, `testId` (`-summary`, `-details`).
- **Variations** — a list with one open and one needing a look (Hebrew items among them); title only.

## IconList

- **Purpose** — a list of short lines, each after a decorative icon: what is included (a tick in the success colour
  before each), what a plan gives. Words to read — not places to go (links) nor facts by name (`KeyValueList`). The
  icons are hidden from a screen reader; the list is named, each line an item.
- **Props** — `items: { id, label, description?, icon? }[]` (`icon`: a line's own; `description`: a sentence under
  the words in the muted text, the words then bold — a feature list), `icon?` (every line's, unless its own),
  `tone?: "success" | "primary" | "neutral"` (the icons' colour; default `neutral`), `ariaLabel` (required: the
  heading's words over it), `testId` (a line `<testId>-<id>`).
- **Variations** — what is included, ticked in the success colour; a line's own icon in the primary colour; features,
  a description under each line.

## Checklist

- **Purpose** — steps to work through, in order: a summary line ("3 of 5 done", a polite `status`), then each step
  as a numbered item with its state (`StateBadge` — the states' one palette and icons, the colour never the only
  sign), a line on what it means now and, where the reader has something to do, an action (a link or a button). Once
  every step is finished the steps can fold behind a Show button, so what comes after is in view. Its words are the
  host's: it knows no step — the screen works out each step's state and passes `t(...)`.
- **Props** — `steps: { id, title, state, stateLabel, detail?, action?: { label, link } | { label, onClick } }[]`,
  `summary(finished, total)` (the summary's words), `isFinished?(step)` (absent, a `done` step counts — pass one
  that counts `cancelled` too for a skipped step), `ariaLabel` (required: the list's name), `headingLevel?` (the
  steps' titles, default 3), `foldWhenFinished?: { showLabel, hideLabel }` (absent, the steps always show), `testId`
  (`-summary`, `-toggle`, `-list`, a step `-<id>` with `data-state`, `-<id>-state`, `-<id>-action`).
- **Variations** — some done, one running, a link and a button action; all done, folded; a skipped step counted as
  finished, the rest ticked live; Hebrew.

## Later additions

- `RecordRow`, `RecordCard`, `FolderRow`, `FolderCard` — `openTestId`,
  `pickTestId`, `nameTestId`, `descriptionTestId`; a card's `detail` line; a
  card with neither `onOpen` nor `link` is not a button; `RowAction.ariaLabel`
  (a control named by its record).
- `PickerList` — `noneTestId`.
