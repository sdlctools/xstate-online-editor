# Timelines patterns — `src/design-system/patterns/timelines/`

Generic time widgets: a time scale that compresses idle gaps, its axis, a tree
of traces with bars and markers, replay controls, and a run's stages in order
(`StatusTimeline` — no time axis; it was a list until it moved here). Import from
`patterns/timelines`. Where a pattern belongs in the hierarchy:
[`README.md`](../../README.md).

Gallery: `/dev/design/patterns/timelines/TimeAxis`,
`/dev/design/patterns/timelines/TraceTimeline`,
`/dev/design/patterns/timelines/ReplayControls` and
`/dev/design/patterns/timelines/StatusTimeline`.

All times (`StatusTimeline` takes none) are epoch milliseconds (`number`); `null` means "not yet". Every
pattern here takes a required **`locale`** (a BCP 47 tag; a screen passes
`i18n.language`), the language its ticks and durations are worded in, as
`DurationText` does. Colours come only from `STATE_PALETTE`
(`components/feedback`) and the palette, read through `paletteVar`
(`design-system/theme`) and set in SVG `style` — a `var()` does not resolve
in a presentation attribute — with `fillOpacity` for transparency. The bars
area is SVG; there is no canvas.

**Direction.** Time runs from the **inline start**: under RTL the axis and the
bars are drawn mirrored (the earliest time at the right), inside a `dir="ltr"`
box whose x positions are flipped by hand, so the tree column, the axis and
the replay scrubber all agree.

## TimeAxis

- **Purpose** — the ruler over a trace: ticks and labels, gap breaks and the
  "now" line, drawn as SVG over a `TimeScale`.
- **The scale** (`timeScale.ts`, pure, exported from the section) —
  `findIdleGaps(intervals, range, minGapMs)` returns the idle stretches longer
  than `minGapMs` where no (merged, clipped) interval is active, including
  stretches at the range's start and end. `createTimeScale({ range, width,
  gaps?, gapWidth = 28 })` shares the width left after one fixed `gapWidth`
  per gap proportionally to time; inside a gap `x(t)` moves proportionally
  across that `gapWidth`, and `invert(px)` is its inverse. `ticks(target?)`
  picks a "nice" step (1 s … 1 d) for the visible time and never lands inside
  a gap; hour and day steps align to local time (a non-whole-hour zone's hours
  do not start on the UTC hour).
- **`formatTick(t, stepMs, locale)`** — `Intl.DateTimeFormat` in local time,
  always 24 h so labels stay short: `09:05:07` under a minute's step, `09:05`
  under a day's, the day and short month at a day or more in the language's
  own words and order (`Nov 18, 09:05`, `18 בנוב׳, 09:05`). The gap label is
  `formatDuration(ms, locale)` from `components/feedback`.
- **Labels** — tick labels are placed with a fixed per-character width
  estimate: each is clamped inside the axis (the first anchored at its start,
  the last at its end, mirrored under RTL), a label is dropped when it would
  touch a kept neighbour, and none sits within the gap break's width plus
  24 px. The gap's duration sits below the axis line, centred in the break.
  The "now" label moves to the other side of its line, or hides, when it would
  touch a tick or gap label.
- **Props** — `scale`, `now?` + `nowLabel?` (a vertical line and its label
  when `now` is inside the range), `height?` (default 28), `locale`, `testId`
  (parts `-tick-<t>`, `-tick-label-<t>`, `-gap-<start>`, `-gap-label-<start>`,
  `-line`, `-now`, `-now-label`).
- **Accessibility** — `aria-hidden` with no `nowLabel`; with one, an `img`
  named by it.
- **Variations** — ticks with an idle gap and a now line; seconds; days with a
  gap in Hebrew.

## TraceTimeline

- **Purpose** — the trace view: a tree column (indent per depth, expand
  toggle, label, meta) beside a bars area that shares its rows, a `TimeAxis`
  on top. The bars area scrolls horizontally; the tree column stays at the
  inline start and both scroll together vertically.
- **Data** — `TraceNode { id, label, meta?, state, bars, markers, children? }`;
  a `TraceBar { id, start, end (null: running, drawn to `now` or the range
  end), state, label?, waits? }` is a rounded bar filled with
  `STATE_PALETTE[state]` at 0.85 whose `waits` stretches are hatched (an SVG
  pattern in a palette colour), and a running bar's end moves through
  `theme.transitions`. A bar's `label` (typically `formatDuration(ms,
  locale)`) is drawn only when it fits inside the bar with padding and clear
  of every marker on its row. A `TraceMarker { id, at, state, shape?, label }`
  sits on its row's centre line, coloured by its state and named by its
  `label` (an `img` with a `<title>`).
- **Marker shapes** — `shape` is a **shape, not a meaning**: `diamond` ◆,
  `circle` ●, `triangle` ▲, `square` ■, `dot` • (the default, smaller). The
  caller maps its own kinds of event onto them (say a checkpoint, a decision,
  a join, a gate, a note) and its `label` carries the meaning; nothing here
  knows a workflow's words.
- **Idle gaps** — stretches over every bar longer than `minGapMs` (default
  10 min) are compressed by the scale to a 28 px break. A caller that already
  knows them passes `gaps` (used as given, so they stay put during replay);
  otherwise they are computed from the bars with running bars counted as
  ending at the range end, for the same reason.
- **Keyboard** (WAI-ARIA tree on the tree column: `role="tree"` / `treeitem`,
  `aria-expanded`, `aria-selected`, `aria-level`, described by the required
  `hint`) — ↑/↓ move the selection, → expands or moves to the first child, ←
  collapses or moves to the parent (the two swapped under RTL), Home/End, `*`
  expands all siblings; `+`/`-` zoom, `0` fits (keys with Ctrl, ⌘ or Alt are
  left to the browser). Clicking a row or its bar selects it. Zoom buttons
  change the drawn width; Ctrl/⌘ + wheel (a native non-passive listener) zooms
  around the pointer, keeping the time under it. **Fit** is the bars area's
  own visible width (its `clientWidth`, less its scrollbar gutter) — never the
  whole component's, which includes the tree column — so a fitted trace has no
  horizontal scrollbar. Fit is the initial zoom and re-fits on resize (a
  `ResizeObserver`) until the reader zooms by hand.
- **Props** — `nodes`, `range`, `now?`, `nowLabel?`, `minGapMs?`, `expanded` +
  `onExpandedChange` (controlled), `selectedId` + `onSelect` (controlled),
  `gaps?`, `ariaLabel`, `hint`, `labels` (the zoom, fit, expand and collapse
  words), `locale`, `rowHeight?` (default 28), `testId`.
- **Test ids** — `<testId>-row-<id>`, `-bar-<id>`, `-bar-label-<id>`,
  `-marker-<id>`, `-wait-<bar>-<n>`, `-toggle-<id>`, `-zoom-in`, `-zoom-out`,
  `-fit`, `-expand-all`, `-collapse-all`, `-bars-area` (the scroll container),
  `-axis…`, each row, bar and marker carrying `data-state`.
- **Variations** — three levels with a running bar, a retry, hatched waits,
  every marker shape and a long idle gap; collapsed with nothing selected;
  Hebrew words and units.

## ReplayControls

- **Purpose** — play back recorded time: to start, play/pause, to end, a
  scrubber and a speed picker, built from `IconAction`, `SliderField` and
  `SelectField`. The position shows the replay clock (`formatTick` in
  `locale`, `dir="auto"`).
- **Direction** — the scrubber (MUI's slider follows the theme) and the
  to-start / to-end icons (`SkipPrevious`, `SkipNext`, flipped with
  `scaleX(-1)` under RTL) follow time, which runs from the inline start like
  the timelines they drive: "to start" points where time begins. **Play and
  pause are not mirrored**: they are media symbols, read the same in every
  language (Material's bidirectionality guidance). A screen that wants the
  whole player left to right in every language (a media player beside a
  video) wraps it in `ForceLTR`.
- **`useReplayClock`** (exported) — while `playing`, advances its own internal
  clock by `speed` × real elapsed time on a 50 ms timer (a slow parent render
  loses nothing; a changed incoming value that is not its own last emission
  resyncs it, as a scrub); pressing play at `range.end` rewinds to
  `range.start` first, and reaching the end sets `value` to the end and
  `playing` to false. No timer runs while paused. The scrubber is a
  `SliderField` with a real step (a nice step of about range / 200, at least
  1 s), so its arrow keys scrub.
- **Props** — `range`, `value` + `onChange`, `playing` + `onPlayingChange`,
  `speed` + `onSpeedChange`, `speeds?` (default `[1, 10, 60, 600]`), `labels`
  (play, pause, speed, position, to start, to end — every one an accessible
  name), `locale`, `testId`.
- **Test ids** — `<testId>-play`, `-to-start`, `-to-end`, `-position…`,
  `-speed`.
- **Variations** — a live replay over one hour; paused mid-way with Hebrew
  labels.

## StatusTimeline

- **Purpose** — stages as a timeline, for a process a reader follows while it runs (an upload, a build, an import):
  a dot per stage coloured and marked by its state — `done` ✓ `success.main`, `running` ⏳ `info.main`, `failed` ✕
  `error.main`, `warning` ! `warning.main`, `waiting` an outlined dot in `text.secondary` (3:1 as a graphic, where
  `text.disabled` is not) — joined by connectors; the stage's name, **its state in words** (the dots are
  `aria-hidden`) and an optional detail line. Drawn with `Box` lists, no `@mui/lab`. `horizontal` lays the stages
  across: a line between dots, in the success colour once the stage before is done, the words centred under each
  dot; it scrolls sideways when it doesn't fit, and mirrors in RTL.
- **Props** — `items: { id, label, state, detail? }[]`, `stateLabels: Record<state, string>` (read after the name:
  "Build — running"), `ariaLabel` (required: the list's name), `orientation?: "vertical" | "horizontal"` (default
  `vertical`), `testId` (a stage `<testId>-<id>` with `data-state`, a connector `<testId>-<id>-connector`).
- **Variations** — a pipeline under way; across the page (a Hebrew stage); a failed stage.
