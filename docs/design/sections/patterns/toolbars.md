# Toolbars patterns — `src/design-system/patterns/toolbars/`

Bars composed from the [Toolbars](../toolbars.md) and [Forms](../forms.md) sections' parts. Import from
`patterns/toolbars`. Where a pattern belongs in the hierarchy: [`README.md`](../../README.md).

Gallery: `/dev/design/patterns/toolbars`.

## ListToolbar

- **Purpose** — the bar over a list of cards (or rows): a `SearchField` in a `search` landmark, the filters after
  it, the actions at its end; an outlined bar on the paper, sticky at the top of its scrolling pane, wrapping onto a
  second line when narrow. It goes **under** a screen's `ListScreenHeader` (the `h1`, the count, the screen's own
  actions), never in its place: the header names the list, the bar narrows and acts on it.
- **Props** — `search?: { value, onChange, clearLabel } & ({ label, placeholder? } | { placeholder })` (the search's
  name: a visible `label`, or the `placeholder` alone, which is then its accessible name — `SearchField`'s own rule;
  never neither), `filters?` (a `SelectField`, a `ToggleIconAction`), `actions?` (buttons, `IconAction`s, a
  `ViewToggle`), `sticky?` (default true), `testId` (the search `-search`).
- **Variations** — a search, a select and actions; a visible search label and a toggle; Hebrew words, the views
  and a new entry.
