import { useState, type ReactNode } from "react";

import type { VisibleLabel } from "../../a11y";
import TextInputField from "../TextInputField/TextInputField";
import { usableNumber, type NumberRules } from "./usableNumber";

export type NumberFieldProps = NumberRules & {
  label: VisibleLabel;
  value: number;
  /** Only ever a number the rules take; a box that holds anything else reports nothing. */
  onChange: (value: number) => void;
  /**
   * The caption while the box holds no usable number — empty, or outside the
   * rules: say what it takes ("A whole number from 1 to 99"). Required, so the
   * reader is told why, not only shown a red box.
   */
  invalidText: VisibleLabel;
  /** A caption while the number is usable; it describes the input. Absent, none. */
  helperText?: ReactNode;
  /** Its unit, at the box's end ("mm"). Absent, none: the host says the units elsewhere. */
  unit?: ReactNode;
  disabled?: boolean;
  required?: boolean;
  /** The input's `id`, for a host that moves focus to it. */
  id?: string;
  /** On the input. */
  testId: string;
};

/**
 * **A number box** that keeps exactly what is typed — a half-typed "1." or an
 * empty box never snaps back — and reports a number only when it is one the
 * host can use; until then the box is marked invalid, says `invalidText`, and
 * the host keeps its last number. Left to right whatever the page's direction,
 * its unit at the end. A new `value` from outside (an undo, a change of units)
 * replaces the text, unless the text already reads as that number.
 */
function NumberField({
  label,
  value,
  onChange,
  min,
  aboveMin = false,
  max,
  integer = false,
  invalidText,
  helperText,
  unit,
  disabled = false,
  required = false,
  id,
  testId,
}: NumberFieldProps) {
  const rules: NumberRules = { min, aboveMin, max, integer };
  const [text, setText] = useState(() => String(value));
  const [shown, setShown] = useState(value);
  if (!Object.is(value, shown)) {
    setShown(value);
    if (usableNumber(text, rules) !== value) setText(String(value));
  }
  const usable = usableNumber(text, rules) !== undefined;
  return (
    <TextInputField
      label={label}
      type="number"
      dir="ltr"
      value={text}
      error={!usable}
      helperText={usable ? helperText : invalidText}
      end={unit}
      disabled={disabled}
      required={required}
      id={id}
      numberBounds={{ min, max, step: integer ? 1 : "any" }}
      onChange={(next) => {
        setText(next);
        const number = usableNumber(next, rules);
        if (number !== undefined) onChange(number);
      }}
      testId={testId}
    />
  );
}

export default NumberField;
