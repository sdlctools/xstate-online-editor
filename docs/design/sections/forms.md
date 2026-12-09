# Forms — `src/design-system/components/forms/`

Fields and settings layouts. Import from `components/forms`. Every field takes its words as props and a `testId`
— on the **input** for a single control, so a test clicks or types into it
directly.

Gallery: `/dev/design/forms`, listed by category — Text, Numbers, Choices, Dates and files, Labels and layout (each
gallery's `group`).

## FieldLabel

- **Purpose** — the one field-label style: `body2`, 600.
- **Props** — `children`, `component?: "label" | "legend" | "span"`,
  `htmlFor?`, `id?`, `testId?`.
- **Variations** — a label for one control; a `legend` heading a `fieldset`.

## SwitchField / CheckboxField

- **Purpose** — a labelled switch or checkbox, with or without a help caption
  that also **describes** the control (`aria-describedby`).
- **Props** — `label`, `checked`, `onChange(checked)`, `help?`, `size?`,
  `disabled?`, `testId` (the input; the caption is `-help`), `testIdOn?:
  "input" | "control"` ( — `control` puts the id on MUI's switch or
  checkbox around the input, for a screen whose tests reach the input inside
  it). `CheckboxField` adds `indeterminate?`.
- **Variations** — small / medium, plain / captioned, disabled; indeterminate
  (checkbox); the test id on the control.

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

## NumberField

- **Purpose** — a number box that keeps exactly what is typed (a half-typed "1." or an empty box doesn't snap back)
  and reports a number only when it is one the host can use. Until then the box is marked invalid
  (`aria-invalid`) **and says why** — `invalidText` replaces the caption, read as the input's description
  (WCAG 3.3.1) — and the host keeps its last number. Left to right (`dir="ltr"`) in either direction, its unit at the
  end (`TextInputField`'s `end`). A new `value` from outside (an undo, a change of units) replaces the text, unless
  the text already reads as that number.
- **Props** — `label`, `value: number`, `onChange(number)`, `invalidText` (required: what it takes — "A whole number
  from 1 to 99"), `min?` (inclusive), `aboveMin?` (`min` itself refused: a length above zero is `min={0} aboveMin`),
  `max?` (inclusive), `integer?` (whole numbers only: a count), `helperText?` (while usable), `unit?`, `disabled?`,
  `required?`, `id?`, `testId` (the input). The input carries `min`, `max` and `step` (`1` with `integer`, else
  `any`), so the spin box's arrows and its announced range follow the rules. Also exports `usableNumber(text,
  rules)`, the check itself.
- **Variations** — a length above zero; a count from 1 to 99 with a caption; zero allowed, in Hebrew, with its unit;
  disabled.

## SliderField

- **Purpose** — a labelled slider: the label at the start, the value at the end
  (`dir="ltr"`), the slider under it, dimmed while off — its notice never
  (: a dimmed warning caption fell to 2.5:1), nor its header
  (: the dimmed value fell to 4.0:1), nor its help; the
  slider inset by its thumb's room at either end, so a thumb at the rail's
  end is never cut by the box around it.
- **Props** — `label`, `value`, `onChange(number)`, `min`, `max`, `step?`
  (`null` snaps the slider to its marks alone — MUI's own; the Hash slider's
  round sizes),
  `valueLabel?`, `marks?` (labelled marks, positioned by their value; the
  slider still steps by `step` — a caller whose marks are the only legal
  values makes them the step's grid, as a time slider of 1, 2, 5, 10 s
  does), `valueText?` (the value as words for a screen reader,
  `aria-valuetext`), `help?` (a neutral helper caption), `notice?` (a
  warning caption), `disabled?`, `input?` ( — a number box at the
  slider's end: `{ label, value, onChange, min, max, step?, unit?,
  emptyText?, disabled? }`, its name required with it; its value in its own
  unit, so a slider over marks' slots can take seconds; a number typed is held
  to its bounds — whole at step 1 — and reported at once, the box keeping the
  reader's text until they leave it or press Enter; with it the header shows
  the label alone, the box being the value; off on its own, or with the
  slider; `width?` in pixels, five digits wide unless a tight row asks for
  less), `icon?` (drawn before the slider, decorative — `aria-hidden`, dimmed
  while off: `-icon`), `testId` (the parts `-value`, `-input`, `-number`,
  `-help`, `-notice`, `-icon`).
- **Variations** — the number; the caller's value words; disabled with a
  notice; marked with a help caption; with a number box; a number box in a
  unit of its own, off on the slider's last mark; an icon before the slider
  with a number box.

## SelectField

- **Purpose** — a small select with its label always shrunk.
- **Props** — `label`, `value`, `onChange`, `options: { value, label,
  disabled? }[]`, `emptyOption?` (a first `""` choice — "All categories"),
  `helperText?`, `disabled?`, `fullWidth?`, `optionDir?`, `testId` (the
  input; options `-option`). A value its options no longer hold still shows.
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
- **`actions?`** — `{ id, label, secondary?, icon?, disabled?, onSelect() }[]`: rows after the options, each under a
  divider, that run `onSelect` instead of being picked (the value and `onChange` untouched) — a switcher's "Add a
  folder" and "Manage folders". Each is `<testId>-action-<id>`. The divider is the row's top border: a Select makes
  every child an option, so a `<Divider>` would be an empty one.
- **Variations** — with an "any" choice; its label hidden (a column filter); required, full width; in a column
  narrower than its floor; disabled with a helper; grouped choices; icons in groups; a line under each choice with a
  heading and two actions (a switcher); a tree with counts (a parent category); several, one locked; short words
  with an "any" choice; in a bar.

## SearchField

- **Purpose** — a words box: a search glyph, the words (`dir="auto"`), a clear
  button while there are any, Escape to clear.
- **Props** — `value`, `onChange`, `placeholder?`, `label?`, `clearLabel`,
  `fullWidth?`, `autoFocus?`, `testId` (the input; `-clear`).

## DateRangeFields

- **Purpose** — two date fields side by side, each bounding the other.
- **Props** — `value: { from, to }` (`YYYY-MM-DD`, `""` open), `onChange`,
  `fromLabel`, `toLabel`, `disabled?`, `testId` (inputs `-from`, `-to`).

## FileInputButton

- **Purpose** — a button that picks files: a `label` over a hidden
  `<input type="file">`, emptied after each pick so the same file reads again.
- **Props** — `label`, `accept` (a string or a list), `onFiles(files)`,
  `multiple?`, `variant?`, `size?`, `startIcon?` (`null` for none),
  `disabled?`, `testId` (the button; the input is `-input`), `inputTestId?`
  ( — the input's own id, for a screen whose tests named it).

## ImageSlot

- **Purpose** — a titled tile for one picture: its heading and a caption ("Required"), the picture once chosen — a
  sunken square until then — what it should show, the file's name (`dir="auto"`), and the buttons to choose, replace
  or remove it (`FileInputButton` for the choosing). A picture may also be dropped on the tile (the outline turns
  primary while one is dragged over; a file of another type is ignored) — a pointer's shortcut, the choose button
  being the keyboard's way. The tile is a `group` named by its heading, and the remove button is named with it
  ("Remove Front view"), so a grid of slots reads apart. The host holds the file; the tile makes the preview's object
  URL and revokes it when the file changes or the tile goes.
- **Props** — `title`, `headingComponent?: "h2" | "h3" | "h4"` (default `h2`), `caption?`, `help?`, `file: File |
  undefined`, `previewAlt`, `accept` (a string or a list, as `FileInputButton`'s), `onFile(file)`, `chooseLabel`,
  `replaceLabel?`, `onRemove?` with `removeLabel` (required together), `actions?` (more buttons after these — a
  camera's), `aspectRatio?` (default square), `disabled?`, `testId` (the tile; `-preview`, `-name`, `-choose`, its
  input `-choose-input`, `-remove`). Also exports `acceptsFile(file, accept)`.
- **Variations** — empty and live (choose or drop); a picture chosen; Hebrew words, a wide preview and an extra
  action; disabled.

## SettingsSection / SettingsFrame (+ `useDraft`)

- **Purpose** — a settings screen: sections (an overline heading over a
  divider, then the fields) in the one scrolling region, over a fixed foot with
  Save (contained) and Cancel (text). The frame is a form: Enter in a one-line
  field saves.
- **Props** — `SettingsSection`: `title`, `description?`, `children`,
  `fold?` ( — `{ summary?, defaultExpanded? }`: the heading a
  disclosure button, `aria-expanded` and `aria-controls` over the
  description and the fields, which stay mounted while folded; the summary
  one line after the title, cut where it runs short, the button's
  description; folded at first unless `defaultExpanded`; absent, always
  open), `testId` (`-title`; with `fold` `-toggle`, `-summary`, `-content`). `SettingsFrame`: `children`, `onSave`, `onCancel`,
  `saveLabel`, `cancelLabel`, `saveDisabled?`, `busy?`, `footer?`, `testId`
  (`-body`, `-save`, `-cancel`).
- **`useDraft(initial, same?)`** → `{ draft, update(patch), dirty, reset,
  commit }` — the draft Save and Cancel act on.

## CopyField

- **Purpose** — machine words to copy (an id, a token, a URL): its label over a
  read-only field in the theme's monospace, `dir="ltr"`, and a copy button
  that says it copied.
- **Props** — `label`, `value`, `copyLabel`, `copiedLabel`, `failedLabel`,
  `disabled?`, `disabledHint?`, `maxRows?`, `testId`.

## ColorField

- **Purpose** — a colour, picked or typed : a swatch over a checkerboard (a translucent colour shows as one)
  that opens the system's colour picker, and a text input (`dir="ltr"`) that
  takes `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` or `rgba()` — the
  forms a translucent token needs, which the native picker cannot write.
  The picker keeps a translucent colour's alpha (`rgba(r, g, b, a)`, MUI's
  own way of writing it). While the text is not a colour the field is
  invalid, says so and reports nothing; a new `value` from outside (an undo)
  replaces the text.
- **Props** — `label`, `value`, `onChange(colour)` (only ever a valid one),
  `pickerLabel` (the swatch's accessible name), `invalidText`, `help?` (a
  caption that describes the input — the editor's contrast ratio),
  `helpTone?: "success" | "error" | "warning" | "neutral"`, `disabled?`,
  `id?` (for a host that moves focus to it), `testId` (the text input; the
  parts `-picker` and `-swatch`).
- **Variations** — opaque; translucent; a passing caption; a failing one;
  disabled. The demos take their colours from the theme in view — a gallery
  draws no colour literal.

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
  `NumberField` does), `testId` (the input).
- **Variations** — a reader's words; machine words with a caption and a
  placeholder; invalid; disabled; several lines; a file to edit (twelve
  lines, monospace); required; a number; a number with its unit; a date; a
  date and a time; a password; an email address.

## Later additions

- `DateRangeFields` — `bounds?: { min?, max? }` (neither end leaves the span —
  a collection's first and last record) and `inputTestIds?: { from?, to? }`.
- `RadioGroupField` — `optionTestId?(value)`: a radio's own id.
- `SelectField` — `testIdOn?: "input" | "display"`.
- `SearchField` — the words box of a list or a table's filters.
