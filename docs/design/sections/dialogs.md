# Dialogs — `src/design-system/components/dialogs/`

The dialog family: one base and the shapes built on it. Import from `components/dialogs` only. Every dialog
takes `testId` (its root) and derives its parts' ids from it, takes every word
as a prop, and passes `dialogProps` (anything else MUI's `Dialog` takes —
`container`, `keepMounted`, …) through. Each carries the theme's direction as
`dir`, so a portalled dialog reads the right way under Hebrew.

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

## FullScreenDialog

- **Purpose** — a dialog that takes the whole window: a header (title, the
  caller's controls, close at the inline end) over a body that fills the rest.
- **Props** — `open`, `onClose`, `title`, `closeLabel`, `actions?`,
  `children`, `testId`, `dialogProps?`. Ids: `-header`, `-title`, `-close`,
  `-body`.
- **Variations** — plain; with header actions.

## Later additions

- `BaseDialog` — `titleTestId`. `ConfirmDialog` — `cancelTestId`,
  `titleTestId`.
