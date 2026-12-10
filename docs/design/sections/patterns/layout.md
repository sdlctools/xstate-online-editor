# Layout patterns — `src/design-system/patterns/layout/`

How a screen's body is divided: panes the reader resizes, a side panel that inspects what is selected, a record's
sections as tabs beside what they share. Import from `patterns/layout`. Where a pattern belongs in the hierarchy:
[`README.md`](../../README.md).

`InspectorPanel` and `DetailTabs` share one rule for the tab on screen (`tabState.ts`, `useActiveTab`): with `tab`
the caller owns it (from the URL, say) and a pick is only reported through `onTabChange`; without, the pattern keeps
it, the first tab first; a `tab` no entry names shows the first tab. Their tabs are `LayoutTab`s — `{ id, label,
content }` — only the selected one's content on the page, its panel named by its tab (`tabPanelProps`).

Gallery: `/dev/design/patterns/layout`.

## SplitPanes

- **Purpose** — two or three side-by-side panes, `start | middle | end`, split by separators the reader drags or
  moves from the keyboard. The middle pane takes the room left over; the side panes have widths, remembered under
  a `storageKey` when given. Logical layout: `start` is on the right in RTL, and the arrows follow the side they
  point to.
- **Keyboard** — a separator is a focusable `separator` (`aria-orientation="vertical"`, `aria-valuenow` its pane's
  width in px, `aria-valuemin`, and `aria-valuemax` once the container is measured or `maxWidth` set): ←/→ move it
  16 px, 64 px with Shift; Home makes the pane its narrowest, End its widest.
- **Bounds** — no pane is narrower than `minWidth` (the middle one included), and a side pane is never wider than
  `maxWidth` nor than the measured container leaves it (the container less the separators, a middle at its minimum
  and the other side pane): a drag, a key or a width stored from a wider window never pushes a pane past the
  container. A drag ends on `pointerup`, `pointercancel` (a touch the browser took for a scroll) or the capture lost.
- **Props** — `start?` with `startSeparatorLabel` (both or neither: without them, `middle | end`), `middle`, `end?`
  (absent, two panes), `startWidth?` (280), `endWidth?` (380), `minWidth?` (160), `maxWidth?`, `endSeparatorLabel`
  (required: the end separator's name), `endFixedWidth?` (the end pane held at this width with no separator, e.g. a
  folded rail; its own width comes back once unset), `storageKey?`, `testId` (`-start`, `-middle`, `-end`,
  `-start-separator`, `-end-separator`).
- **Variations** — three panes; two, remembered and capped; a narrow container.

## InspectorPanel

- **Purpose** — a side panel that inspects what is selected, at home in `SplitPanes`' end pane: a header (the
  title as a heading, a subtitle, a header-end slot for a `StateBadge` or actions, a close `IconAction`), a tab
  strip (`PanelTabs`) and a body that scrolls (focusable, so the keyboard scrolls it too) while the header stays.
- **Escape** — anywhere inside the panel calls `onClose`, **unless something inside already used it** (a
  `SearchField` clearing its words, a menu closing — `event.defaultPrevented`): the first Escape clears the search,
  the next one closes the panel.
- **Props** — `title`, `subtitle?`, `headingLevel?` (default 2), `headerEnd?`, `tabs: LayoutTab[]`, `tab?` +
  `onTabChange?`, `onClose?` (absent, no close button and Escape does nothing), `closeLabel`, `ariaLabel` (the
  `complementary`'s name), `tabsLabel` (the strip's own name — not the panel's), `testId` (also the tabs' id prefix:
  `-close`, `-tabs`, `-tab-<id>`, `-panel`).
- **Variations** — in `SplitPanes`, controlled, a Hebrew title and a state; uncontrolled with no close, an `h3`; a
  search inside it, Escape first clearing then closing.

## DetailTabs

- **Purpose** — a record's detail body: its sections as tabs (`PanelTabs`, tall, sized to their words) in the main
  column, and what every tab shares (a state, a few facts, actions) in an aside at the top of the inline-end column
  (the left in RTL). Under `md` the aside comes first, above the tabs.
- **Props** — `tabs: LayoutTab[]`, `tab?` + `onTabChange?`, `aside?`, `asideLabel` (the aside's `complementary`
  name), `tabsLabel` (the strip's name), `asideWidth?` (360 px), `testId` (also the tabs' id prefix: `-tabs`,
  `-tab-<id>`, `-panel`, `-aside`).
- **Variations** — sections with a summary aside (a state and a `KeyValueList`, a Hebrew tab); without an aside.
