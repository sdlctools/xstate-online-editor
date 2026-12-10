# Menus — `src/design-system/components/menus/`

Menus. Import from `components/menus`. Both carry the theme's direction as `dir`, and choosing
an entry closes the menu before the entry runs.

## AnchoredMenu

- **Purpose** — a menu hanging from a button, aligned to its inline end
  (right in LTR, left under RTL — `Popover` places by the page's sides, so the
  end is picked from the theme); entries that are actions or real links, the
  current one marked (`aria-current`).
- **Props** — `anchorEl: HTMLElement | null`, `onClose`, `entries: { id,
  label, icon?, onClick?, link?, selected?, disabled? }[]`, `testId`.
- **Variations** — link entries with the current one marked; action entries
  with icons.
