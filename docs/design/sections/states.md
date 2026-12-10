# States — `src/design-system/components/states/`

Loading, empty and missing. Import from `components/states`.

## EmptyState

- **Purpose** — an empty list: the words centred and muted (`py: 4`), with an
  optional icon above and action below.
- **Props** — `children`, `icon?`, `action?`, `tone?: "muted" | "notice"` (`notice`: the words in a small
  warning `Alert`, the icon at its start and the action at its end, `role="status"` so it is announced politely),
  `fill?` (fill the pane it is in, at least 160 px, the words in its middle — an empty tab), `testId`.
- **Variations** — words alone; with an icon and an action; a notice in the middle of an empty tab.
