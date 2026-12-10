# Trees patterns — `src/design-system/patterns/trees/`

The tree view: one collapsible tree for every tree the app draws (Runtime v2's
examples). Import from `patterns/trees`. Where a pattern belongs in the hierarchy:
[`README.md`](../../README.md).

## TreeView

- **Purpose** — a collapsible tree in the sidebar's look: branches that open
  in place (a chevron, `aria-expanded`, the children mounted only while
  open), leaves that link or select, the node on screen marked
  (`aria-current="page"`, selected), each level set in by the **inline
  start** (`paddingInlineStart`: two units, two more per level — the
  sidebar's rule), so the tree mirrors under RTL. Nested lists (`ul > li >
  ul`), no `ForceLTR`.
- **WAI-ARIA's tree pattern** — the root is a named `tree`, each
  row a `treeitem` (a link where the node has one) with its `aria-level`, a
  branch's row `aria-expanded` and owning its open `group` (`aria-owns`).
  **One tab stop** — the row last focused, else the node on screen, else the
  first. ↓ / ↑ move through the rows in view, Home / End to the first and
  last, → opens a closed branch or steps into an open one, ← closes an open
  branch or steps out to its parent — the two arrows swapped under RTL — and
  Enter follows the link, selects the node or opens a folder.
- **Nodes** — `TreeNode = { id, label, icon?, image? (a thumbnail in a round avatar, in place of the icon, hidden
  from a screen reader), caption? (a line under the label), secondary? (a count at the
  row's end), link? (a LinkTarget), children? (a branch; `[]` is an empty
  one), selectable?, dir?, disabled? (a leaf that does nothing now — focusable, `aria-disabled`) }`.
- **Two kinds of branch** —
  - a **folder that only opens** (an examples folder): the row is
    the toggle, and stays out of the link count;
  - a **destination** (`selectable`, or with a `link` — a folder whose
    contents can be shown): the row selects or links, and its chevron is a
    button of its own for the pointer (`-<id>-toggle`, `toggleLabel` its
    tooltip) — `aria-hidden` and out of the tab order, since → / ← open
    and close the branch from its row.
- **Props** — `nodes`, `open: ReadonlySet<string>` + `onToggle(id)`
  (controlled: the caller opens the chain to what is on screen, and keeps
  the rest as the reader left it), `activeId?`, `onSelect?(node)` (a
  selectable node with no link), `toggleLabel?(node, open)`, `wrapLabels?` (a long label wraps instead of ending in an ellipsis — for names that must be read whole), `ariaLabel`
  (required), `hint` (required — how the tree is worked, "Up and
  down arrows to move, right to open, left to close, Enter to go.": read
  with the tree by a screen reader, its `aria-describedby`, out of sight; the
  app's words are `hints.tree`), `testId`.
- **Test ids** — `testId` (the root list), `-<id>` (a row), `-<id>-toggle`,
  `-<id>-group` (a branch's open children), `-hint`.
- **Also exports** `ancestorsOf(nodes, id)` — the branches above a node,
  outermost first: what to open so it is in view — and `visibleNodes(nodes,
  open)`, the rows in view top to bottom, each with its branch: what the
  keyboard walks.
- **Variations** (one demo each) — a menu opened on the page on screen;
  folders as destinations with counts; nothing open; long names (an
  ellipsis); Hebrew names (RTL); 1,000 leaves; empty; thumbnails and a line under each.
- **A row's name** is its own label (`aria-labelledby`): an open branch owns its group (`aria-owns`), whose rows
  would otherwise run on into the branch's name.
