# Forms — `src/design-system/components/forms/`

Fields and settings layouts. Import from `components/forms`. Every field takes its words as props and a `testId`
— on the **input** for a single control, so a test clicks or types into it
directly.

## FieldLabel

- **Purpose** — the one field-label style: `body2`, 600.
- **Props** — `children`, `component?: "label" | "legend" | "span"`,
  `htmlFor?`, `id?`, `testId?`.
- **Variations** — a label for one control; a `legend` heading a `fieldset`.

## SwitchField

- **Purpose** — a labelled switch, with or without a help caption
  that also **describes** the control (`aria-describedby`).
- **Props** — `label`, `checked`, `onChange(checked)`, `help?`, `size?`,
  `disabled?`, `testId` (the input; the caption is `-help`), `testIdOn?:
  "input" | "control"` ( — `control` puts the id on MUI's switch around the
  input, for a screen whose tests reach the input inside it).
- **Variations** — small / medium, plain / captioned, disabled; the test id
  on the control.

## RadioGroupField

- **Purpose** — one choice of several, as radios: a `fieldset`
  whose legend (the `FieldLabel` style) names the group, labelled radios the
  arrow keys move between, an optional help caption that describes it.
- **Props** — `label`, `options: { value, label, disabled?, preview? }[]`, `value`,
  `onChange(value)`, `row?`, `help?`, `size?` (default `small`), `look?: "plain" | "cards"` (`cards`: each choice an
  outlined card, the chosen one's outline primary (`data-chosen`), its words in 600 and an option's `preview` after
  them, hidden from a screen reader — Settings → Appearance's themes, each in miniature), `disabled?`, `testId` (the
  `radiogroup`; each radio's input `<testId>-<value>`, the help `-help`).
- **Variations** — in a row; with a help caption that follows the choice; one
  under another, medium; cards with previews; a choice off and the whole group off.

## SegmentedToggle

- **Purpose** — two or three words side by side, one always on: an exclusive `ToggleButtonGroup` of word buttons that
  is never empty (a click on the pressed one is swallowed). Its icon-only sibling, for a list's view, is
  [`ViewToggle`](./toolbars.md#viewtoggle); a choice of more than a few, or one that needs a caption per choice, is
  `RadioGroupField` or `SelectField`.
- **Props** — generic over the value (`SegmentedToggle<V extends string>`, as `ViewToggle`): `options: { value,
  label }[]`, `value: V`, `onChange(value: V)`, `ariaLabel` (the group's name, required), `size?` (default `small`),
  `fullWidth?` (stretch over a form's row, the buttons sharing it), `disabled?`, `help?` (a caption under it that
  describes the group, `aria-describedby`: what the choice changes), `testId` (an option `<testId>-<value>`, the help
  `-help`).
- **Variations** — two words; three, medium; with a help caption (a colour mode); full width with Hebrew words and a
  caption; full width, disabled.

## SelectField

- **Purpose** — a small select with its label always shrunk.
- **Props** — `label`, `value`, `onChange`, `options: { value, label,
  disabled? }[]`, `emptyOption?` (a first `""` choice — "All categories"),
  `helperText?`, `error?` (marked invalid, as `TextInputField`'s; `helperText` says why), `disabled?`, `fullWidth?`,
  `optionDir?`, `testId` (the input; options `-option`). A value its options no longer hold still shows.
  It is at least 160 px wide **or as wide as its container where that is
  narrower** (`min-width: min(160px, 100%)`), so a grid of selects in
  a half-panel column — the mask editor's twelve — fits without `fullWidth`.
  `labelHidden?`: the label read, not drawn — a filter under its
  column's header, whose place names it — the outline without a notch.
  `look?: "field" | "bar"` (`bar`: a select in a header or a toolbar — the label read and shown on hover, not drawn;
  the words and the arrow in the bar's colour, the outline in the divider's; no 160 px floor: a header's language).
  `startIcon?`: an icon at the closed field's start, faded (文A).
- **Options' extras** (all optional): `icon` (before the words), `secondary` (a line under them), `group` (a heading,
  `<testId>-group`, over each run of consecutive options of a group — a name may head two runs), `level` (a depth in
  a tree: indented while the list is open, not in the closed field), `end` (something at the option's end: a count),
  `short` (its words in the closed field: a language's code in a narrow header; with `multiple`, the picks joined;
  the empty choice still shows its own words). With `icon`, `secondary` or `end`, the closed field draws the chosen
  option's parts in a row.
- **`multiple`** — `value: string[]`, `onChange(string[])`, a tick box on each option, the picks joined in the closed
  field ("he, en, ja"), `locked?` (values always picked and not to be unpicked: a default language among its
  translations). It takes no `emptyOption` (a type error; ignored at run time): none picked is already "any".
  `noneText?`: the closed field's words while none is picked ("none"), faded and no choice of the list's; blank without it.
- **`actions?`** — `{ id, label, secondary?, icon?, disabled?, onSelect() }[]`: rows after the options, each under a
  divider, that run `onSelect` instead of being picked (the value and `onChange` untouched) — a switcher's "Add a
  folder" and "Manage folders". Each is `<testId>-action-<id>`. The divider is the row's top border: a Select makes
  every child an option, so a `<Divider>` would be an empty one.
- **Variations** — with an "any" choice; its label hidden (a column filter); required, full width; in a column
  narrower than its floor; disabled with a helper; grouped choices; icons in groups; a line under each choice with a
  heading and two actions (a switcher); a tree with counts (a parent category); several, one locked; short words
  with an "any" choice; in a bar.

## TextInputField

- **Purpose** — one line of words: the label always shrunk above
  it (as `SelectField`'s), a caption that describes it, an invalid state.
- **Props** — `label`, `value`, `onChange(text)`, `helperText?`, `error?`,
  `placeholder?`, `dir?: "ltr" | "auto"` (machine words, or a reader's own),
  `disabled?`, `required?` (the label's asterisk and the input's `required`;
  the host still says what is missing), `id?`, `multiline?` (two to six
  lines, spell-checked), `rows?` (with `multiline`: starts at this many lines
  and grows to twice that — a file to edit), `monospace?` (the theme's
  monospace face, never spell-checked), `type?: "text" | "number" | "date" |
  "datetime-local" | "password" | "email"` (the value still a string, `""` for none;
  `datetime-local` is `YYYY-MM-DDTHH:mm` in the reader's zone; `password`
  hides what is typed; `email` brings a phone's keyboard with `@` and is left to right unless `dir` says otherwise), `autoComplete?` (absent, `off` — `new-password` for a
  `password`, so the browser offers no saved one; a sign-in form passes
  `current-password`), `end?` (a unit at the box's end, inside it — "mm";
  shown, not part of the name or the value), `numberBounds?: { min?, max?, step? }` (with `type="number"`: the
  input's own bounds and stride — the arrows' and the announced range; the host still judges what is typed, as
  `NumberField` does), `autoFocus?` (focused when it mounts: a dialog's one field), `labelHidden?` (the label read, not drawn, as
  `SelectField`'s: a cell under its column's name), `testId` (the input).
- **Variations** — a reader's words; machine words with a caption and a
  placeholder; invalid; disabled; several lines; a file to edit (twelve
  lines, monospace); required; a number; a number with its unit; a date; a
  date and a time; a password; an email address.

## Later additions

- `RadioGroupField` — `optionTestId?(value)`: a radio's own id.
- `SelectField` — `testIdOn?: "input" | "display"`.
