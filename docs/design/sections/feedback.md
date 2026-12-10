# Feedback — `src/design-system/components/feedback/`

Telling the reader what happened. Import from `components/feedback`.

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

## Later additions

- `SnackbarProvider` — mounted by `AppThemeWithLang` (was `main.tsx`), so any
  tree under the theme has the queue. An action takes `href?` — a real link
  (a new tab, a middle click) whose plain click runs `onClick` — and
  `testId?`: the snackbar sits outside the router, so a router link cannot
  render there; the screen passes `navigate` and `useHref`'s address.
- `InlineAlert` — its detail in the theme's monospace token.
