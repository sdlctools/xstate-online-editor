# Toolbars — `src/design-system/components/toolbars/`

Actions and the bars they sit in. Import from `components/toolbars`.

Gallery: `/dev/design/toolbars`, listed by category — Buttons and actions, Bars and headers (each gallery's `group`).

## IconAction

- **Purpose** — an icon-only action: a small `IconButton` under its tooltip,
  named by the tooltip's words, **always in an inline-flex `span`** so a
  disabled one still shows its tooltip.
- **Props** — `label`, `children` (the icon), `onClick?`, `link?` (a
  `LinkTarget`: react-router's `Link` and `to`, or an `href`), `disabled?`,
  `pressed?` (a toggle: `aria-pressed`, primary while pressed), `color?:
  "default" | "primary" | "error"`, `edge?`, `tooltipPlacement?: "top" | "bottom" | "start" | "end"` (`start` /
  `end` by the text's direction, mirrored under RTL — a rail's action, whose tooltip must not cover its neighbours;
  default `bottom`), `testId`. Named once, on the button: the span around it carries no name (a plain span may
  carry none, ARIA 1.2).
- **Variations** — default and error; disabled; a toggle; a link; its tooltip at the line's end.

## HintButton

- **Purpose** — a text button with a hint: a small `Button` under a
  tooltip that says what it does. Its visible words are its name (WCAG 2.5.3);
  the hint **describes** it — the button is `aria-describedby` a hidden copy of
  the hint, read after the name, and the tooltip is for the eyes. It always
  sits in an inline-flex `span`, so a **disabled** one still shows its tooltip.
- **Props** — `children` (the words), `hint`, `onClick?`, `link?` (a
  `LinkTarget`), `variant?: "text" | "outlined" | "contained"` (default text),
  `color?: "primary" | "success" | "error"`, `startIcon?`, `disabled?`, `busy?`
  (`aria-busy`, and a hidden spinner in the icon's place), `testId`.
- **Variations** — outlined, contained and success; disabled; busy; a link.

## ToggleIconAction

- **Purpose** — a header's Save: primary and `aria-pressed` while
  `active` (the record is dirty), quiet otherwise.
- **Props** — `label`, `children`, `onClick`, `active`, `pressed?`, `disabled?`, `activeIcon?` (the icon while
  active: ☆ → ★), `showLabel?` (its words beside the icon — an outlined button, `aria-pressed` kept: a filter's
  ☆ Favorites), `testId`.
- **Variations** — Save, quiet and active; its words beside it, the icon filled while on.

## ListScreenHeader

- **Purpose** — a list screen's top bar: back, the title (`h1`) over its
  count, the actions, over a bottom divider; one spacing (`pb: 1.5`, `mb:
  0.5`, `gap: 1`).
- **Props** — `title` **or** `heading` (: a node of the screen's own
  in the title's place, bringing its own `h1` — a `Breadcrumbs` trail with
  `currentComponent="h1"`), `count?`, `back?` (a `BackButton`), `actions?`,
  `wrap?` (let the **title** wrap to a second line instead of ellipsis),
  `children?` (a second row), `titleDir?`, `testId` (`-title`, or `-heading`
  for a heading's box, `-count`, `-actions`).
- **Variations** — title and count with one action; with back and a long
  reader-typed title; wrapping actions with a second row; a trail in the
  title's place.
- **The row always wraps** — the title box shrinks to nothing and
  the actions are pinned, so a narrow square used to crush the `h1` to zero
  width (WCAG 1.4.10, the reflow gate). The actions drop to a line of their
  own instead; with room for both, nothing wraps and no window that fits them
  changes.

## ActionBar

- **Purpose** — a row of actions: wrapping, centred, an optional rule on one
  side; named, a `role="toolbar"`.
- **Props** — `children`, `divider?: "top" | "bottom" | "none"`, `justify?:
  "start" | "end" | "space-between" | "fill"` (`fill`: every action as wide as the others, on one line), `dense?`,
  `ariaLabel?`, `testId`.
- **Variations** — divider on top with one action pushed to the end (a
  panel's controls); dense under a divider (a compact toolbar); buttons at the end;
  spread apart; sharing the row out (a side column's Edit · Delete).

## ViewToggle

- **Purpose** — a list's view switch (list · compact cards · cards): an
  exclusive `ToggleButtonGroup` of icons, each named, its tooltip describing
  it.
- **Props** — `value`, `onChange`, `options` (`{ value, label, icon }`),
  `ariaLabel`, `testId` (each button `<testId>-<value>`).
- **See also** — [`SegmentedToggle`](./forms.md#segmentedtoggle), the same group with words on its buttons.

## SelectionBar

- **Purpose** — what the picks of a list can do: a tri-state select-all, a
  chip counting the picks that clears them (Delete or Backspace on the chip;
  the cross is titled), the caller's actions. **Beside a table the
  select-all is left out** (all four of its props absent) — the table's
  header has one.
- **Props** — `checked?`, `indeterminate?`, `onToggleAll?`,
  `selectAllLabel?` (together or none), `count`, `countLabel`, `onClear`,
  `clearLabel`, `actions?`, `testId` (`-select-all`, `-selected-count`),
  `rootTestId?` (default `<testId>-export`).
- **Variations** — some picked, then all; nothing picked; beside a table.

## Later additions

- `IconAction` — `popupOpen?` (a menu button: `aria-haspopup="menu"`,
  `aria-expanded`); `popupKind="dialog"` for a popover of controls rather
  than a menu (`aria-haspopup="dialog"` — a popover of settings in a top bar); `expanded?` for a disclosure — `aria-expanded`
  with no `aria-haspopup` (a panel folded to a rail and opened again: a
  table's filters).
- `ToggleIconAction` — `pressed?: boolean | null`: `null` for a Save that
  opens a dialog, so it carries no `aria-pressed`.
- `ListScreenHeader` — used by every list screen; a title the tests read by
  its old id wraps it in a `span`.

## SplitMenuButton

- **Purpose** — a main button and an arrow beside it that opens a menu (`ButtonGroup`). What either does is the
  host's: an entry may act at once (a language) or become the main button's action (Log in → Register, the host
  passing `selected`).
- **Props** — `label`, `startIcon?`, `onClick?` (absent, the main button opens the menu too — a unit picker, mm ▾
  — and is the one control, named "`menuLabel` `label`"; the arrow is only drawn), `menuLabel` (the arrow's accessible
  name, required), `options: { id, label, icon?, selected?, disabled? }[]`, `onSelect(id)`, `variant?` (`outlined` /
  `contained`), `color?`, `size?` (default `small`), `fullWidth?`, `disabled?`, `testId` (`-main`, `-arrow`, `-menu`,
  `-option-<id>`).
- **Accessibility** — the arrow says `aria-haspopup="menu"`, `aria-expanded` and `aria-controls`; with `selected` the
  menu is a radio menu (`menuitemradio`, `aria-checked`). The menu is portalled with the page's direction (`dir`) and
  hangs from the group's inline end; Escape and a click outside close it.
- **Variations** — the entry picked becomes the button's action; an entry acts at once (a language); contained, large,
  full width; disabled.

## FloatingAction

- **Purpose** — a screen's one main action, an extended floating button (an icon before the words) at the window's
  foot, at the line's end (the bottom left under RTL).
- **Props** — `label`, `icon`, `onClick?`, `link?` (a real link when it goes somewhere), `placement?` (`window`, the
  default, fixed; `inline`, in the flow), `offset?` (px from the window's foot; absent, it
  floats `FLOATING_ACTION_GAP_PX` — 16 — above the height a shell publishes in `SHELL_FOOTER_HEIGHT_VAR`,
  `--shell-footer-height`, so it never covers a footer, and 16 above the foot when there is none), `color?` (default `primary`),
  `disabled?`, `testId`.
- **Variations** — a list's action; secondary, in Hebrew; disabled.

## PopoverIconAction

- **Purpose** — an icon action that opens a popover, with an optional count badge on the icon: a top bar's
  notifications or inbox.
- **Props** — `label` (the tooltip and the name; say the count in it), `icon`, `count?` (0 or absent: no badge),
  `badgeMax?` (default 99, then `99+`), `children: (close) => ReactNode` (the popover's body), `width?` (px, default
  400), `testId` (`-badge`, `-popover`).
- **Rules** — the button says `aria-haspopup="dialog"` and `aria-expanded`; the popover hangs from the button's
  inline-end edge (mirrored under RTL, as `AnchoredMenu`), carries the theme's `dir`, is at most 70% of the window
  high; Escape or a click outside closes it.
- **Variations** — with a count, none, over the cap; in Hebrew, narrow.
