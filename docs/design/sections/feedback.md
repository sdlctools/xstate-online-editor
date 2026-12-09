# Feedback — `src/design-system/components/feedback/`

Telling the reader what happened. Import from `components/feedback`.

Gallery: `/dev/design/feedback`.

## SnackbarProvider + `useSnackbar()`

- **Purpose** — the app's one snackbar and its queue.
  `src/main.tsx` mounts the provider once, inside `AppThemeWithLang`; a screen
  calls `const { show } = useSnackbar()` and
  `show({ message, severity?, action?, duration?, testId? })`.
- **Rules** (`snackbarQueue.ts`, pure) — one at a time, in order: a message
  arriving while one shows **cuts it short**, and each waits for the last to
  leave. A message is cut short only once it has **begun to enter** — MUI's
  `Snackbar` forwards only `onEnter` / `onExited` of its transition, and a
  snackbar closed before it was drawn open would never exit and stall the
  queue. A click elsewhere does not dismiss it (`clickaway`); Escape, its
  close button, its action and its timer do.
- **Message** — `severity` absent: a plain dark bar; present: a filled `Alert`
  (success, info, warning, error). `action: { label, onClick }` — one button,
  which also closes it. `duration` in ms (default 6000), `null` until
  dismissed. `testId` its own (else the provider's, `app-snackbar`); the parts
  `-message`, `-action`.
- **Announced by its weight** — an `error` or `warning` as an
  `alert` (read at once), anything else — plain, `success`, `info` — as a
  `status` (read when the reader is idle). A snackbar goes by itself, so an
  action in one must be reachable some other way too, or the message must
  stay (`duration: null`).
- **Outside a provider** `useSnackbar` throws, naming the fix: a test of a
  component that uses it wraps it in a `SnackbarProvider`.
- **Variations** — plain (3 s), each severity, with an action (10 s), until
  dismissed, a queue of three.

## InlineAlert

- **Purpose** — an alert in the page's flow, with an optional title, action,
  close, and a **detail block** — machine words in monospace, pinned `dir="ltr"`.
- **Props** — `severity`, `title?`, `children`, `detail?`, `action?`,
  `onClose?`, `variant?: "standard" | "outlined"`, `dense?`, `testId`
  (`-detail`).
- **Variations** — error; error with a title and detail; success; outlined
  warning with an action; dense, dismissible info.

## FeedbackStrip

- **Purpose** — the raised strip: a paper box with a one-pixel border in its
  tone, optional actions at its end, optionally capped and scrolling.
- **Props** — `tone: "info" | "success" | "neutral"`, `children`,
  `maxHeight?`, `actions?`, `ariaLabel?` (a named `region`), `testId`.
- **Variations** — info (the comment block), success with actions (the changes
  strip), neutral and capped (the next-moves bar).

## StatusText

- **Purpose** — a one-line outcome in its tone's colour, announced: an
  `error` as an `alert`, anything else as a `status`.
- **Props** — `tone: "error" | "success" | "warning" | "info" | "neutral"`
  (`neutral` the text's own colour —), `children`, `emphasis?`
  (`body2` in 600 rather than a caption — a result that is the line's point), `testId`.

## StateBadge

- **Purpose** — a generic lifecycle state as icon, colour and word: the one
  place a state meets its palette colour and icon (`STATE_PALETTE`,
  `STATE_ICON`, both exported), so every component that colours by state — a
  badge, a later timeline's bars — agrees.
- **States** — `done` (`success.main`, `CheckCircleRounded`), `running`
  (`info.main`, `AutorenewRounded`, turning, still under reduced motion),
  `failed` (`error.main`, `ErrorRounded`), `waiting` (`warning.main`,
  `HourglassTopRounded`), `cancelled` (`controlBorder`, `BlockRounded`),
  `idle` (`text.secondary`, `RadioButtonUncheckedRounded`). Every key holds
  3:1 on every surface (`contrast.test.ts` measures them): `cancelled` is
  `controlBorder`, not `text.disabled`, which is under 3:1 for an icon or a
  chip's border.
- **Props** — `state`, `label` (required: the state's word), `variant?:
  "chip" | "text" | "icon"` (default `chip`), `size?: "small" | "medium"`
  (default `small`), `testId` (its root, with `data-state={state}`).
- **Accessibility** — the colour is never alone: each state has its own icon,
  and its word is shown (`chip`, `text`) or is the name of the icon (`icon`:
  `role="img"` + `aria-label`, so a screen reader has it without a hover; the
  tooltip repeats it for the eyes, describing rather than renaming).
- **Variations** — every state as a chip; as text with Hebrew words; icons
  only; medium.
- **See also** — `StatusText` (an outcome in a line, announced), `LabelChip`
  (`tables`: a record's own label, not a lifecycle), `ProgressChip`
  (`states`: how far a running job has got).

## DurationText

- **Purpose** — how long something took or has taken so far, as a `<time>`
  (`dateTime="PT…S"`): two units at most (`0s`, `45s`, `4m 12s`, `1h 03m`,
  `2d 4h` in English; under a second and negative are zero seconds), counting
  up every second while it runs.
- **Props** — `start`, `end` (epoch ms; `null` still going), `now?` (the
  clock for a running span: given, shown as is; absent, `Date.now()`
  re-rendered every second, the interval cleared on unmount), **`locale`**
  (required: the BCP 47 tag the units are worded in — a screen passes
  `i18n.language`), `testId`. Also exports the pure `formatDuration(ms, locale)`.
- **The units** are the language's own narrow unit words from
  `Intl.NumberFormat` (`style: "unit"`, `unitDisplay: "narrow"`) — `4m 12s`,
  `4 דק׳ 12 שנ׳` — so no unit letter is hard-coded English and a caller passes
  one tag, not four words with their plural rules. (`Intl.DurationFormat`
  would do the joining too, but it is ES2025 — outside this project's `lib`
  and absent from older browsers — and would not keep the two-unit rule.) The
  element is `dir="auto"` and carries `lang`, so Hebrew units read right to
  left on any page.
- **Variations** — finished spans in English; the same in Hebrew; a running
  span counting up.

## ToastStack

- **Purpose** — toasts that pile up in the window's block-end, inline-end
  corner (bottom right in English, bottom left in Hebrew), several at once,
  the newest nearest the corner. The caller owns the list, so a toast can
  carry its own buttons.
- **Props** — `items: { key, content, severity?, severityLabel?, duration? }[]`
  (oldest first), `onDismiss(key)` (its close button or its timer; the caller
  drops it), `max?` (default 4: only the newest are drawn), `closeLabel`,
  `label` (the region's name), `testId` (each toast `-<key>`, its `-close`,
  `-icon`, and `-<key>-slot` its folding wrapper).
- **Rules** — `duration` in ms, default `TOAST_DURATION_MS` (30 s), `null`
  until dismissed; the timer **pauses** while the pointer or the focus is on
  the toast and goes on with what was left. The severity (default `info`)
  shows as an **icon** (MUI's `Alert` icons) as well as the edge's colour;
  with `severityLabel` the icon is an image named by it, without one it is
  decoration and the content says what kind of news it is. A dismissed toast
  **fades and folds away** (`Grow` + `Collapse` on the theme's durations, so
  at once under reduced motion), `aria-hidden` and `inert` meanwhile. The
  region is `aria-live="polite"`; the empty corner lets clicks through.
- **Placement** — below the `lg` breakpoint the stack stands 88 px up, above
  the snackbar's lane (bottom-centre, and full width on a phone), so a toast
  and a snackbar never cover each other; from `lg` it sits 24 px from the
  corner.
- **ToastStack or `useSnackbar()`** — the snackbar is the app's one passing
  message, queued, one at a time ("Saved."): use it for the outcome of what
  the reader just did. A ToastStack is for news that arrives on its own and
  may pile up (a job finished elsewhere, a request waiting for an answer),
  each staying long enough to act on, the caller keeping the list (and what
  each says reachable elsewhere too, since it goes by itself).
- **Variations** — piled up with a short timer; until dismissed; Hebrew.

## ChangesStrip

- **Purpose** — what to do with unsaved changes: the strip a screen shows
  while what it holds differs from the record it opened — **Update** (make
  them part of the record), **Save as copy** (keep the record, save a new one
  with them), **Discard**. A `FeedbackStrip` in the `success` tone, a named
  `region`.
- **Props** — `title` (required: its first words and the region's name),
  `summary?` (what changed, worded), `note?` (why an action is missing — a
  read-only or protected record), `problem?` (a failed save, as an `alert`),
  `update?`, `copy?`, `discard` (required — changes can always be dropped),
  `testId` (`-summary`, `-note`, `-problem`, `-update`, `-copy`, `-discard`).
  Each action is `{ label, hint?, onClick?, link?, disabled?, busy? }`: a
  `hint` makes it a `HintButton` (the hint describes, never renames); a
  `link` takes the action somewhere (a protected record's settings in
  Update's place).
- **Pairs with** the shell's unsaved-work guard
  (`useUnsavedWorkGuard`, `src/views/main/unsavedWork.ts`): while the strip
  shows, the screen declares its work unsaved, so a reload or a change of
  language asks first; the strip offers the ways out.
- **Variations** — update, copy or discard; a longer summary; protected (its
  settings in Update's place); read-only (no Update); discard only; saving,
  then a failed save; Hebrew.

## Later additions

- `SnackbarProvider` — mounted by `AppThemeWithLang` (was `main.tsx`), so any
  tree under the theme has the queue. An action takes `href?` — a real link
  (a new tab, a middle click) whose plain click runs `onClick` — and
  `testId?`: the snackbar sits outside the router, so a router link cannot
  render there; the screen passes `navigate` and `useHref`'s address.
- `FeedbackStrip` — `maxHeight` takes a CSS length too.
- `InlineAlert` — its detail in the theme's monospace token.
