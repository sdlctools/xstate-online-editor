# Dialogs — `src/design-system/components/dialogs/`

The dialog family: one base and the five shapes the app's 22 dialog
compositions reduce to. Import from `components/dialogs` only. Every dialog
takes `testId` (its root) and derives its parts' ids from it, takes every word
as a prop, and passes `dialogProps` (anything else MUI's `Dialog` takes —
`container`, `keepMounted`, …) through. Each carries the theme's direction as
`dir`, so a portalled dialog reads the right way under Hebrew.

Gallery: `/dev/design/dialogs` — every variation open in its own frame
(`gallery/DialogFrame.tsx`).

## BaseDialog

- **Purpose** — the dialog every dialog is built on: a title, a body, an
  actions row, at one of two widths, labelled by its title.
- **Props** — `open`, `onClose`, `title`, `children?` (the body, in
  `DialogContent`), `actions?` (in `DialogActions`), `width?: "xs" | "sm" |
  "full"` (default `xs`; `full` the window's width less a margin, 8 px on a
  phone, 32 px from `sm`, and from `md` its height too, so a body can fill it
  exactly — a workspace, the MDX editor's sections), `fullWidth?` (default `true`), `dividers?`, `testId`,
  `dialogProps?`, `closeLabel?` (a ✕ at the title's end, an `IconAction` named by these words, closing as Escape
  does; absent, none). Ids: `<testId>`, `-title`, `-content`, `-actions`, `-close`.
- **Variations** — `xs` / `sm` / `full`; full width or sized to the content; dividers
  (a scrolling body); no actions row.

## ConfirmDialog

- **Purpose** — a question with two answers, Cancel then the confirm; or, without a `cancelLabel`, a notice with
  one ("Done").
- **Props** — `open`, `onClose`, `onConfirm`, `title`, `message?` (one
  `DialogContentText`), `detail?` (a server's words, set apart in a `pre`, `dir="ltr"`, in the theme's monospace,
  as they came), `children?` (under them), `confirmLabel`, `cancelLabel?` (absent, the confirm stands alone),
  `closeLabel?` (a ✕ that cancels; hidden while busy), `fillActions?` (the buttons share the width, through
  `ActionBar`'s `justify="fill"`), `tone?: "default" | "destructive"`, `confirmVariant?:
  "contained" | "text"` (default contained), `busy?` (both buttons off, a
  spinner in the confirm, Escape ignored), `confirmDisabled?`, `width?`,
  `testId`, `confirmTestId?` ( — the confirm's own id, for a screen
  whose tests named it), `dialogProps?`. Ids: `-message`, `-detail`, `-cancel`,
  `-confirm`.
- **Variations** — default / destructive tone; contained / text confirm; the
  confirm under a screen's own id; busy; a ✕ and the buttons sharing the width (a warning); one answer (a
  success notice); a server's words set apart, in Hebrew (an error).

## DeleteManyDialog

- **Purpose** — delete the picked rows: a destructive confirm with an error
  slot, so a failed write stays in the dialog beside the question.
- **Props** — as `ConfirmDialog` less `tone` / `confirmVariant` (its
  `confirmTestId` too), plus `error?` (an error `Alert`, `-error`).
- **Variations** — plain, with a failed delete, busy.

## FormDialog

- **Purpose** — a dialog that is a form: its fields, Cancel and Save.
- **Keyboard** — **Enter** in a one-line field submits; **Ctrl / ⌘ + Enter**
  submits from anywhere, a multiline field included, where a plain Enter is a
  new line; Enter mid-composition (an IME) and Shift + Enter do not. A
  `submitDisabled` or `busy` form submits by no route.
- **Props** — `open`, `onClose`, `onSubmit`, `title`, `children` (the fields),
  `submitLabel`, `cancelLabel`, `submitDisabled?`, `busy?`, `submitNote?`
  (: words beside the buttons, read with Save — why it is off, or a
  refusal; absent, the actions row is the buttons alone), `width?`,
  `testId`, `dialogProps?`. Ids: `-form`, `-cancel`, `-submit`,
  `-submit-note`.
- **Variations** — one-line (Enter), multiline at `sm` (Ctrl / ⌘ + Enter), busy,
  a note beside Save.

## ProgressDialog and `useCancellableJob`

- **Purpose** — a job under way, in a dialog, that can be cancelled until it
  starts writing.
- **`useCancellableJob()`** → `{ phase: "idle" | "working" | "writing",
  progress, busy, run, cancel }`. `run({ work(signal, report), write? })`
  answers `{ status: "done", value } | { status: "cancelled" } | { status:
  "failed", error }`. `cancel()` aborts the work and is **refused while
  writing**; a second `run` cancels the first; **unmounting cancels**; a work
  that throws once aborted is `cancelled`, never `failed`.
- **ProgressDialog props** — `open`, `title`, `children?` (above the bar),
  `progress?: { done, total } | null` (absent: indeterminate), `caption?`
  (the bar is named by the dialog's title and described by the caption),
  `cancelLabel`, `onCancel` (the button, Escape, the backdrop),
  `cancelDisabled?` (while writing), `width?`, `testId`, `dialogProps?`. Ids:
  `-progress`, `-caption`, `-cancel`.
- **Variations** — indeterminate, determinate, writing (Cancel off), and a
  live job in the gallery.

## FullScreenDialog

- **Purpose** — a dialog that takes the whole window: a header (title, the
  caller's controls, close at the inline end) over a body that fills the rest.
- **Props** — `open`, `onClose`, `title`, `closeLabel`, `actions?`,
  `children`, `testId`, `dialogProps?`. Ids: `-header`, `-title`, `-close`,
  `-body`.
- **Variations** — plain; with header actions.

## SectionedDialog

- **Purpose** — a notice read in sections (what the app stores, a privacy notice, the terms): the title, then each
  section's `h3` with a decorative icon beside it and its words under it, the body scrolling between rules, one Close
  at the foot. On `BaseDialog` (`sm`, dividers), named by its title; Escape and the backdrop close it too.
- **Props** — `open`, `onClose`, `title`, `sections: { id, icon, title, body }[]`, `closeLabel`, `dialogProps?`,
  `testId` (`-section-<id>`, `-close`).
- **Variations** — a notice in four sections; in Hebrew, two sections.

## NoticeDialog (+ `useNoticeDismissal`)

- **Purpose** — a notice met on the first visit (an early beta, a change of terms, a maintenance window), dismissed
  for a while: a title (a decorative logo before it, if any), a warning chip, a line of introduction, a list of what
  to expect each led by a decorative icon (an emoji), anything more, and one button. Its button, Escape and the
  backdrop all dismiss it. Presentational: the host opens it.
- **Props** — `open`, `onDismiss`, `title`, `image?` (`aria-hidden`; give an `<img>` `alt=""`), `badge?`,
  `badgeIcon?` (absent, a construction sign; `null` for none), `intro?`, `items?: { id, icon?, title, text? }[]`,
  `children?`, `dismissLabel` ("Got it", "Don't show again"), `width?: "xs" | "sm"`, `dialogProps?`, `testId`
  (`-image`, `-badge`, `-intro`, `-item-<id>`, `-dismiss`).
- **`useNoticeDismissal(key, days)`** → `{ dismissed, dismiss }`: the dismissal kept in `localStorage` under the
  caller's key (the app's own prefix: `app.betaNotice`) as the time it was dismissed; dismissed until `days` days
  later, then the notice opens again on the next load. It follows a dismissal in another tab (the `storage` event);
  an unreadable or future-dated value is no dismissal; where storage refuses, it lasts the page's life. A pre-render
  counts it dismissed, so the static markup carries no dialog. Wire it as `<NoticeDialog open={!dismissed}
  onDismiss={dismiss} … />` — the shell does not, today. The pure parts are exported too: `isNoticeDismissed(key,
  days, now?)`, `dismissNotice(key, now?)`, `subscribeToNotice(key, listener)`, `forgetNoticeDismissals()` (a
  test's reset).
- **Variations** — an early beta with a logo, a badge and a list; in Hebrew, no logo; plain, a paragraph and one
  button.

## Later additions

- `BaseDialog` — `titleTestId`. `ConfirmDialog`, `DeleteManyDialog` —
  `cancelTestId`, `titleTestId`. `FormDialog` — `submitTestId`,
  `cancelTestId`.
- `ProgressDialog` — `barTestId`, `captionTestId`. With `useCancellableJob` it
  shows a long job's progress (an import, an indexing pass) with a Cancel that
  stops it.
