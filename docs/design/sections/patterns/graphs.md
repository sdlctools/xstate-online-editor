# Graphs patterns — `src/design-system/patterns/graphs/`

Generic graph widgets. Import from `patterns/graphs`. Where a pattern belongs
in the hierarchy: [`README.md`](../../README.md).

Gallery: `/dev/design/patterns/graphs/CommitGraph`.

## CommitGraph

- **Purpose** — a git history as a lane graph, newest commit at the top: rails
  and curved merge edges in SVG at the rows' start, a dot per commit (a ring
  for a merge), the subject and short sha beside it, a legend naming the
  lanes.
- **Layout** — `layoutCommitGraph(commits, options)` (pure, `layout.ts`, with
  `assignColumns` and `branchNameFromMerge`): columns from the parent links
  (one past the deepest parent, never the date), the trunk walked first-parent
  from the deepest tip, each merge's further parents traced back as branches
  on lanes of their own (a branch into a branch too), packed onto at most
  `maxLanes` rows when they don't overlap. A branch is named by
  `branchName(merge, tip)`, else the merge's subject (GitHub's and git's
  wording), a decoration on its tip, its sha. It reads a merge workflow; a
  squash or rebase history is one lane.
- **Props** — `commits` (`GraphCommit`: `id`, `sha`, `parents`, `refs`,
  `subject`, `author?`, `date?`; newest first), `trunkLabel`, `branchName?`,
  `maxLanes?`, `label` (the list's name), `title?`, `caption?`, `hint` (the
  keys), `lanesLabel`, `emptyLabel`, `rowExtra?` (after the subject),
  `details?` (the selected commit's, under the graph), `selected?` /
  `onSelect?`, `height?` (the most, 560; past it the rows scroll), `testId`
  (`-row-<sha>`, `-lane-<id>`, `-lanes`, `-details`, `-empty`, `-hint`).
- **Keys** — each row is a button (`aria-pressed` on the selected, one tab
  stop); ↑ ↓ Home End move the selection and the focus inside the list.
- **Direction** — the graph area is `dir="ltr"` in every language (a picture of
  a history, like a chart); subjects and lane names read in their own
  direction (`dir="auto"`).
- **Colours** — the theme's **series colours**: a lane's `hue` is its series
  slot (`seriesColor(theme, hue)`), the trunk slot 0, the branch lanes cycling
  slots 1–7 (`LANE_HUES`), so a lane holds 3:1 on every surface in every theme
  and follows light/dark. Set in SVG `style` (a `var()` does not resolve in a
  presentation attribute); the selected row's tint is `theme.alpha` over
  `paletteVar(theme, "primary.main")`.
- **Variations** — two features into develop with details; six branches over
  four lanes; Hebrew subjects; empty.
