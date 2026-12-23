import type { ReactNode } from "react";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";

import { monospaceOf } from "../../../theme/typography";
import { visuallyHidden, type VisibleLabel } from "../../a11y";

export type TextInputFieldProps = {
  label: VisibleLabel;
  value: string;
  onChange: (value: string) => void;
  /** A caption under it — what goes in it; it describes the input. */
  helperText?: ReactNode;
  /** The value is not one it takes: the field is marked invalid, and `helperText` should say why. */
  error?: boolean;
  /** Shown while it is empty — an example, never the label's words. */
  placeholder?: string;
  /** `ltr` for machine words (an id, a CSS value), `auto` for a reader's own. Absent, the page's. */
  dir?: "ltr" | "auto";
  disabled?: boolean;
  /** It must be filled: the label carries the asterisk and the input `required`. The host still says what is missing. */
  required?: boolean;
  /** The input's `id` — for a host that moves focus to it. Absent, MUI's own. */
  id?: string;
  /**
   * Several lines — a summary, a description: the box grows with
   * the words, from two lines to six. Absent, one line.
   */
  multiline?: boolean;
  /** With `multiline`: the box starts at this many lines and grows to twice that (a file to edit). Absent, two to six. */
  rows?: number;
  /** Set in the theme's monospace face, never spell-checked (a file, code). */
  monospace?: boolean;
  /**
   * What the input takes: `number` (a spin box), `date` (the browser's date
   * picker, `YYYY-MM-DD`), `datetime-local` (a date and a time of day,
   * `YYYY-MM-DDTHH:mm`, the reader's own zone), `password` (what is typed
   * is hidden — a key, a token) or `email` (an address: a phone's keyboard
   * with `@`, left to right whatever the page's direction). The value is
   * still a string, `""` for none. Absent, words.
   */
  type?: "text" | "number" | "date" | "datetime-local" | "password" | "email";
  /**
   * The input's `autocomplete`. Absent, `off` — or `new-password` for a
   * `password`, which keeps the browser from offering to fill a saved one;
   * a sign-in form passes `current-password`.
   */
  autoComplete?: string;
  /** At the input's end, inside the box: a unit ("mm"). Shown, not part of the input's name or value. */
  end?: ReactNode;
  /**
   * With `type="number"`: the input's `min`, `max` and `step` — the spin
   * buttons' bounds and stride, read out as the spin box's range. They limit
   * the arrows only; the host still judges what is typed. Absent, none.
   */
  numberBounds?: { min?: number; max?: number; step?: number | "any" };
  /** Focused when it mounts: the one field of a dialog that asks for it (a name). Absent, not. */
  autoFocus?: boolean;
  /**
   * **The label read, not drawn**, as `SelectField`'s — an input whose place
   * names it already: a cell under its column's name. The label stays the
   * input's accessible name; the outline has no notch for it. Absent, it shows.
   */
  labelHidden?: boolean;
  /** On the input. */
  testId: string;
};

/**
 * **A labelled text input** — one line of words, its label always
 * shrunk above it (as `SelectField`'s), a caption that describes it and an
 * invalid state. Ids, names, font stacks and sizes; several lines of words or
 * a file to edit; a number with its unit, a date, a date and a time, a key.
 */
function TextInputField({
  label,
  value,
  onChange,
  helperText,
  error = false,
  placeholder,
  dir,
  disabled = false,
  required = false,
  id,
  multiline = false,
  rows,
  monospace = false,
  type = "text",
  autoComplete,
  end,
  numberBounds,
  autoFocus = false,
  labelHidden = false,
  testId,
}: TextInputFieldProps) {
  const lines = rows !== undefined && rows > 0 ? { minRows: rows, maxRows: rows * 2 } : { minRows: 2, maxRows: 6 };
  return (
    <TextField
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      helperText={helperText}
      error={error}
      placeholder={placeholder}
      disabled={disabled}
      required={required}
      id={id}
      type={type}
      autoFocus={autoFocus}
      size="small"
      fullWidth
      {...(multiline ? { multiline: true, ...lines } : {})}
      {...(monospace ? { sx: { "& textarea, & input": { fontFamily: monospaceOf, fontSize: "0.8125rem" } } } : {})}
      slotProps={{
        inputLabel: { shrink: true, ...(labelHidden && { sx: visuallyHidden }) },
        htmlInput: {
          "data-testid": testId,
          dir: dir ?? (type === "email" ? "ltr" : undefined),
          spellCheck: multiline && !monospace,
          autoComplete: autoComplete ?? (type === "password" ? "new-password" : "off"),
          ...(type === "number" && numberBounds),
        },
        ...(end !== undefined && { input: { endAdornment: <InputAdornment position="end">{end}</InputAdornment> } }),
      }}
    />
  );
}

export default TextInputField;
