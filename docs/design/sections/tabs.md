# Tabs — `src/design-system/components/tabs/`

Tab strips. Import from `components/tabs`.

## PanelTabs

- **Purpose** — a panel's strip of tabs: words as written (`textTransform:
  none`), no minimum tab width, `px: 1`, a divider under it.
- **Props** — `tabs: { id, label, disabled?, link?, icon?, caption?, closable? }[]` (`icon` drawn by the `icons` and
  `cards` looks, decorative — the words name the tab; `caption`, a second line, by `cards`; `closable: false` keeps
  a tab open when the strip closes tabs), `value: string |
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
  tab `<testId>-tab-<id>`), `onClose?(id)` with `closeLabel(tab) => string` (required with it: the close button's
  name, the ×'s tooltip — "Close {{label}}" in the host's words; see *Closing tabs*; the `strip` look's, either
  orientation; absent, nothing closes and the strip renders as it always has). The section also exports `panelTabIds(idPrefix, id)` (`{ tab, panel }`, the ids
  `tabPanelProps` uses), for a host that points at a tab or panel itself.
- **Variations** — compact full width (a side panel); each tab naming its
  panel (`idPrefix`); a disabled tab; tall (a dialog's strip); vertical — a
  sidebar of sections (the theme editor's); link tabs sized to their words (a
  routed strip); `look="cards"` (a widget's tab bar, one tab off); `look="icons"` (a side panel's tabs);
  `look="icons"` with `fullWidth={false}` (a screen body's tabs, each as wide as its words); closable tabs, the first
  kept open (`onClose`, `closable: false` — an editor's open files).

### Closing tabs

`onClose` asks the host to close a tab; the host drops it from `tabs` and, when it was the one on screen, sets the
next `value` (its neighbour, and the address if the strip is routed). The strip never removes a tab itself.

**Where the close controls sit, and why.** WAI-ARIA lets a `tablist` own nothing but tabs, and a tab hold no
control (a tab is a button: no interactive content inside it). axe enforces the first: `aria-required-children`
fails a button *anywhere* inside the tablist, even beside a tab in a wrapper with `role="none"` (checked on axe
4.14). So the closing is split, and no named control is inside the tablist:

- **The ×** — beside each closable tab, its sibling in a wrapper (`<testId>-close-<id>`; the wrapper has no role,
  so the tablist still owns only the tab). It is the pointer's: `aria-hidden`, not focusable, its tooltip the
  `closeLabel`. Clicking it neither picks the tab nor takes the focus. MUI's `Tabs` still sees one child per tab
  (the wrapper, which passes `selected`, `onChange`, … on to its `Tab`): its roving focus is by registration, not
  by DOM siblings, so the arrows are unaffected, and its indicator spans the tab and its ×.
- **The close button** — after the tablist, outside it: a real `IconAction` named `closeLabel(tab)` for the tab on
  screen (`<testId>-close`), none when that tab isn't closable. It is the Tab stop after the strip, never in the
  arrows' roving, and out of sight until it has the focus (`:focus-within`), like a skip link.
- **The tab** itself takes **`Delete`** and the **middle click**, and says so: `aria-keyshortcuts="Delete"` on each
  closable tab.

**The keyboard**

| Key | On | Does |
| --- | --- | --- |
| ← / → (↑ / ↓ vertical), Home, End | a tab | moves between the tabs (MUI's roving focus); never onto a × or the close button |
| Enter, Space | a tab | puts it on screen |
| Delete | a closable tab | closes it; a tab with `closable: false` ignores it |
| Tab | the strip's tab | to the close button, for the tab on screen; Tab again leaves the strip |
| Enter, Space | the close button | closes the tab on screen |

**The focus after a close** from inside the strip (`Delete`, the close button): on the tab the host puts on screen
when the closed tab was on screen, otherwise on the tab before it (after it, for the first) — never dropped to the
page. A close by the pointer (×, middle click) leaves the focus where it was.
