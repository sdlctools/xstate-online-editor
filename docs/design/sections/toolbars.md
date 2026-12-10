# Toolbars — `src/design-system/components/toolbars/`

Actions and the bars they sit in. Import from `components/toolbars`.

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

## ActionBar

- **Purpose** — a row of actions: wrapping, centred, an optional rule on one
  side; named, a `role="toolbar"`.
- **Props** — `children`, `divider?: "top" | "bottom" | "none"`, `justify?:
  "start" | "end" | "space-between" | "fill"` (`fill`: every action as wide as the others, on one line), `dense?`,
  `ariaLabel?`, `testId`.
- **Variations** — divider on top with one action pushed to the end (a
  panel's controls); dense under a divider (a compact toolbar); buttons at the end;
  spread apart; sharing the row out (a side column's Edit · Delete).

## Later additions

- `IconAction` — `popupOpen?` (a menu button: `aria-haspopup="menu"`,
  `aria-expanded`); `popupKind="dialog"` for a popover of controls rather
  than a menu (`aria-haspopup="dialog"` — a popover of settings in a top bar); `expanded?` for a disclosure — `aria-expanded`
  with no `aria-haspopup` (a panel folded to a rail and opened again: a
  table's filters).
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
