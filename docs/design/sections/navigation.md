# Navigation — `src/design-system/components/navigation/`

Moving between places. Import from `components/navigation`.

## Breadcrumbs

- **Purpose** — where the reader is in a nested tree: MUI's `Breadcrumbs`,
  every step above a link-styled button (or a real link), the current place
  text with `aria-current="page"`, names `dir="auto"`.
- **Props** — `crumbs: { id, label, onClick?, link?, plain? }[]` (`plain`: a
  step with no place of its own — a category — shown as text), `current`,
  `ariaLabel`, `separator?` (default `/`), `testId` (each crumb
  `<testId>-<id>`, the current one `-current`), `currentComponent?` (the
  element the current place is — `"h1"` where the trail is a screen's title,
 , and then it wraps anywhere; default a `p`).
- **Variations** — a nested folder; the top alone; a chevron separator with
  the steps as links; as a list screen's title (`ListScreenHeader`'s
  `heading`, its current crumb the `h1`).

## NavDrawer

- **Purpose** — a navigation sheet: what a rail becomes under a narrow window
 . A temporary drawer off the *start* edge of the window (MUI reads
  the theme's direction, so it opens from the right under RTL) over a
  backdrop, holding whatever the rail held.
- **Props** — `open`, `onClose`, `label` (**required** — it is a modal
  `dialog`), `children`, `width?` (280 px, never more than 85 % of the
  window), `id?` (so its opener can point at it), `testId` (the surface
  behind it is `-root`).
- **Variations** — the shell's navigation, a wider sheet.
- **Accessibility** — a named `role="dialog"` with `aria-modal`; it keeps the
  focus while open and hands it back to its opener; Escape and the backdrop
  close it. The caller closes it on a navigation.

## NavRail

- **Purpose** — a narrowed sidebar's entries: each its icon alone, named by a tooltip beside the rail (towards the
  body, mirrored under RTL) and by its accessible name. A place is a link, `aria-current` and in the primary colour
  where the reader is; a group of places (a folder) opens an `AnchoredMenu` of every place under it, and is current
  while the reader is on one of them. The landmark around it is the host's `nav`. The shell's collapsed sidebar is
  one (`views/main/Sidebar.tsx`, `railItemsOf`).
- **Props** — `items: { id, label, icon, current?, link | menu }[]` (`label` required; `link`: a `LinkTarget`;
  `menu`: the `AnchoredMenuEntry`s it opens), `testId` (an entry `<testId>-<id>`, a menu `<testId>-menu-<id>`).
- **Variations** — links, a folder's menu (a Hebrew entry in it), the current one primary.
