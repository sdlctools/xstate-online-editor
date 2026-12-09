# Navigation — `src/design-system/components/navigation/`

Moving between places. Import from `components/navigation`.

Gallery: `/dev/design/navigation` — switch the direction to see the arrows
turn. Listed by category — Sidebars and link lists, Where the reader is (each gallery's `group`).

## BackButton

- **Purpose** — the back arrow that starts a header: an `IconAction` whose
  arrow **points the way back** — left in LTR, right under RTL (an inline
  `transform`, which the RTL stylis plugin leaves alone).
- **Props** — `label` (where it goes), `onClick?`, `link?`, `edge?` (default
  `start`), `testId` (the icon is `-icon`).
- **Variations** — a button; a link.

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

## ExpandToggle

- **Purpose** — a tree row's chevron: one rotation for every tree — closed, it
  points the way the text runs; open, down. `aria-expanded`, and its click
  never reaches the row.
- **Props** — `expanded`, `onToggle`, `label`, `controls?`, `testId`
  (`-icon`).
- **Variations** — closed, open.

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

## NavLinkList

- **Purpose** — a headed list of places, each a row with a badge (an icon or a picture), a title, a caption and a
  chevron that points the way the text runs (mirrored under RTL). Every row is a real link (or a button, with
  `onClick`); the row for where the reader is says so (`aria-current="page"`).
- **Props** — `heading` (over the list, and its name), `headingLevel?: 2 | 3 | 4 | 5 | 6` (default 2), `hideHeading?`
  (read, not shown, where a panel's header says it), `framed?` (each row an outlined paper, the larger badge),
  `items: { id, title, caption?, icon? | image?, badge?, link?, onClick?, current?, disabled? }[]` (`badge`: a count or
  chips before the chevron), `testId` (the heading `-heading`, a row `<testId>-item-<id>`).
- **Framed, the current row** is outlined in `primary.main` with a 4 px inline-start edge — not only a different
  fill, which is too faint a difference to see (WCAG 1.4.11).
- **Variations** — an index with one row current and one disabled; a picture for the badge under an `h3`; framed,
  with counts and chips.

## FormSteps

- **Purpose** — where a form of several steps is: the steps in a row, those done ticked, the one on lit; on a narrow
  window the words go under the dots (one stepper, `alternativeLabel` below `md`).
- **Props** — `steps: { id, label, note?, error? }[]`, `active` (an index), `ariaLabel`, `doneLabel` (read after a step
  done), `testId` (a step `<testId>-step-<id>`).
- **Accessibility** — a named ordered list (`ol`/`li`); the step on says so (`aria-current="step"`), a step done says
  `doneLabel` to a screen reader (a hidden word); a step can show it went wrong (`error`).
- **Variations** — a wizard, Back and Next; a step gone wrong, in Hebrew.

## IconLinkRow

- **Purpose** — a few icon links in a row, spread evenly (links out of the app at a drawer's foot): a named `nav` of
  `IconAction` links, each named for where it goes. The addresses are the host's.
- **Props** — `items: { id, icon, label, link }[]`, `ariaLabel`, `testId` (a link `<testId>-<id>`).
- **Variations** — links out, each opening a tab.

## SidebarFooter

- **Purpose** — the foot of a sidebar: an outlined card with a © badge, a line ("Acme © 2026") and the small print
  under it in small links. A link to a page is a real link; one that opens a dialog is a button that looks like a link.
  The words, the year and the dialogs are the host's.
- **Props** — `title`, `links: { id, label, link?, onClick? }[]`, `linksLabel` (the links' navigation name), `icon?`
  (default ©), `testId` (a link `<testId>-link-<id>`).
- **Variations** — the small print, each a dialog; links to pages, in Hebrew.
