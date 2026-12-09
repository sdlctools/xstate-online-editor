# Cards — `src/design-system/components/cards/`

Card grids. Import from `components/cards`. `RecordCard` and `FolderCard` are one shape
(`cardShell.tsx`): an outlined card, a **square** action area on top, then a
caption row whose two lines are always there — so in one grid a folder stands
exactly as tall as the records beside it.

Gallery: `/dev/design/cards` — the previews are drawn in the theme's own
squares.

## CardGrid

- **Purpose** — as many columns as fit at a card size's least width, and
  **`gridAutoRows: max-content`** (an `auto` row in a box of definite height is
  stretched and squashes its cards).
- **Props** — `children`, `size?: "compact" | "medium" | "comfortable"`
  (160 / 220 / 260 px), `scroll?` (be the one scrolling region), `ariaLabel?`
  (a named `group`), `testId`.
- **Variations** — compact, medium, comfortable.

## RecordCard

- **Purpose** — a saved record as a card: the preview in a square that opens
  it, the name and its line, the actions and the pick.
- **Props** — `preview`, `name`, `caption?`, `onOpen?` / `link?`,
  `openLabel` (the square's accessible name), `actions?`, `pick?`
  (`indeterminate?` —), `selected?`, `testId`
  (`-open`, `-name`, `-pick`, `-selected`).
- **Chosen from a grid** — `selected` (optional; absent, nothing changes): the
  card picked from a grid of them, its `onOpen` choosing it. Shown by a thick
  outline in the primary colour **and** a check mark beside the name, so it is
  not colour alone; read as the square's state — a button's `aria-pressed`
  (`false` too, so a reader knows it can be chosen), a link's `aria-current`, or
  the card's own `aria-current` when it does nothing. Name the square for the
  choice (`openLabel` "Use Brand"). Where several may be chosen, use `pick`.
- **Variations** — full; a third line; a record that will not read; chosen from
  a grid, one selected; name only, opened by a link.

## FolderCard

- **Purpose** — a folder as a card: a large icon on a tinted square where a
  record card has its preview, then the same caption row.
- **Props** — `name`, `count?`, `onOpen?` / `link?`, `openLabel`, `icon?`,
  `actions?`, `pick?` (: a lobby picks folders and records alike, a
  folder's covering its whole subtree), `testId`.
- **Variations** — with a count and an action; its own icon, no count; picked
  and partly picked.

## IconCard

- **Purpose** — a way somewhere as a card: an icon in the primary colour
  beside the label (and a line), the whole card one action area.
- **Props** — `icon`, `label`, `description?`, `onClick?` / `link?`, `testId`
  (`-open`).
- **Variations** — Home's cards in a medium grid; with a description, as a
  button.

## StatTile

- **Purpose** — one figure on a dashboard: what is counted in a small line,
  the figure large under it (`dir="ltr"` inside, so a number or a duration
  reads left to right in every language), and optionally its change, a
  breakdown and the window's shape. With `onOpen` or a `link` the whole tile
  is one action area, the way into the rows it counts (its parts are then
  all `span`s, as a button's content must be).
- **Props** — `label`, `value`, `unmeasured?` (the words in the figure's
  place when it was never measured — not a 0; hides `value` and `change`),
  `change?: { percent, label, riseIsGood? }` (a chip signed in text, "-15%",
  followed out of sight by `label`, "against the previous 30 days"; green when
  the change is good news, red when not, grey when it rounds to 0),
  `trend?: { values, label, directionLabels }` (a `Sparkline` from `charts`,
  coloured like the chip and saying the change's direction — or, with no
  change, its own — in the caller's words), `detail?` (badges with counts, or
  a line), `onOpen?` / `link?`, `testId` (`-open`, `-value`, `-change`,
  `-detail`, `-trend`).
- **Accessibility** — the change's sign is its text, so the colour never says
  it alone; the sparkline is an image named by its label and described by its
  direction.
- **Variations** — figures only; with a breakdown, as a button or a link;
  with a change and a trend (a rise that is good, a fall that is good, a
  steep rise); never measured; a line of detail and a long label; Hebrew.
