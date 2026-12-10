# Layout patterns — `src/design-system/patterns/layout/`

How a screen's body is divided: panes the reader resizes. Import from `patterns/layout`. Where a pattern belongs in
the hierarchy: [`README.md`](../../README.md).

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
