# Tabs — `src/design-system/components/tabs/`

Tab strips. Import from `components/tabs`.

Gallery: `/dev/design/tabs`.

## PanelTabs

- **Purpose** — a panel's strip of tabs: words as written (`textTransform:
  none`), no minimum tab width, `px: 1`, a divider under it.
- **Props** — `tabs: { id, label, disabled?, link?, icon?, caption? }[]` (`icon` drawn by the `icons` and `cards`
  looks, decorative — the words name the tab; `caption`, a second line, by `cards`), `value: string |
  false`, `onChange?(id)`, `size?: "compact" | "tall"` (36 / 48 px),
  `fullWidth?` (default true; false sizes each tab to its words, from the start, and scrolls — the `strip` and
  `icons` looks),
  `ariaLabel`, `idPrefix?` (: each tab takes the id
  `<idPrefix>-tab-<id>` and the selected one `aria-controls` its panel; the
  host spreads `tabPanelProps(idPrefix, id)` — `role="tabpanel"`, its id,
  `aria-labelledby` its tab — on the panel it renders, so a screen reader
  names the panel by its tab; absent, the tabs carry no ids),
  `orientation?: "horizontal" | "vertical"` (: `vertical` stands the
  strip down the start edge as a sidebar of sections — the tabs stacked, their
  words at the start, the up and down arrows moving between them, the divider
  along the inline end; `fullWidth` does not apply; absent, the strip across
  the top), `look?: "strip" | "icons" | "cards"` (`strip`, the default; `icons`: an icon over each word, sharing
  the width, 56 px — a side panel's tabs; `cards`: each tab an outlined card open at the bottom, an icon in a round
  badge, the words and a caption, the selected card on the page's background so it opens into the panel, its badge
  primary — a widget's tab bar, 80 px, scrolling; both horizontal, `size` not theirs, `fullWidth` the `icons`
  look's only; one tablist under all three, so the arrows, `idPrefix` and link tabs work the same), `testId` (each
  tab `<testId>-tab-<id>`). The section also exports `panelTabIds(idPrefix, id)` (`{ tab, panel }`, the ids
  `tabPanelProps` uses), for a host that points at a tab or panel itself.
- **Variations** — compact full width (a side panel); each tab naming its
  panel (`idPrefix`); a disabled tab; tall (a dialog's strip); vertical — a
  sidebar of sections (the theme editor's); link tabs sized to their words (a
  routed strip); `look="cards"` (a widget's tab bar, one tab off); `look="icons"` (a side panel's tabs);
  `look="icons"` with `fullWidth={false}` (a screen body's tabs, each as wide as its words).
