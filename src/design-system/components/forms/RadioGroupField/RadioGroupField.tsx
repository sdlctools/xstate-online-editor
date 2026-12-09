import { useId, type ReactNode } from "react";
import Box from "@mui/material/Box";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Typography from "@mui/material/Typography";

import type { VisibleLabel } from "../../a11y";
import FieldLabel from "../FieldLabel/FieldLabel";

/** One choice of the group. */
export type RadioOption<V extends string = string> = {
  value: V;
  label: VisibleLabel;
  disabled?: boolean;
  /**
   * With `look="cards"`: a picture of the choice after its words (a theme's
   * light and dark schemes in miniature). Decoration — hidden from a screen
   * reader; the words name the choice.
   */
  preview?: ReactNode;
};

export type RadioGroupFieldProps<V extends string = string> = {
  /** The group's name — its legend, and what a screen reader says on entering it. */
  label: VisibleLabel;
  options: readonly RadioOption<V>[];
  value: V;
  onChange: (value: V) => void;
  /** Side by side (a short choice: Merge / Override / Skip) rather than one under another. */
  row?: boolean;
  /** A caption under the choices, describing the group — what the one chosen does. */
  help?: ReactNode;
  size?: "small" | "medium";
  /**
   * `cards`: each choice an outlined card, the chosen one's outline in the
   * primary colour, its words in 600 and its `preview` after them — a choice
   * the reader compares by eye (Settings → Appearance's themes). Absent,
   * plain radios.
   */
  look?: "plain" | "cards";
  disabled?: boolean;
  /** On the radio group (`role="radiogroup"`); each radio's input is `<testId>-<value>`, the help `<testId>-help`. */
  testId: string;
  /** A radio's own test id, for a screen whose tests named them before. */
  optionTestId?: (value: V) => string;
};

/**
 * **One choice of several, as radios**: a `fieldset` whose legend
 * (the `FieldLabel` style) names the group, MUI's `RadioGroup` of labelled
 * radios — the arrow keys move the choice, as the pattern asks — and an
 * optional help caption that describes it. The Import dialog's Merge /
 * Override / Skip, per category and per folder, was two hand-built groups
 * with no name.
 */
function RadioGroupField<V extends string = string>({
  label,
  options,
  value,
  onChange,
  row = false,
  help,
  size = "small",
  look = "plain",
  disabled = false,
  testId,
  optionTestId,
}: RadioGroupFieldProps<V>) {
  const cards = look === "cards";
  const legendId = useId();
  const helpId = useId();
  return (
    <Box component="fieldset" disabled={disabled} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      <FieldLabel component="legend" id={legendId}>
        {label}
      </FieldLabel>
      <RadioGroup
        row={row}
        value={value}
        onChange={(_event, next) => onChange(next as V)}
        aria-labelledby={legendId}
        aria-describedby={help === undefined ? undefined : helpId}
        data-testid={testId}
        sx={cards ? { gap: 1 } : undefined}
      >
        {options.map((option) => {
          const words = (
            <Typography variant={size === "small" ? "body2" : "body1"} sx={cards ? { fontWeight: 600, minWidth: 120 } : undefined}>
              {option.label}
            </Typography>
          );
          return (
            <FormControlLabel
              key={option.value}
              value={option.value}
              disabled={disabled || option.disabled}
              control={<Radio size={size} slotProps={{ input: { "data-testid": optionTestId?.(option.value) ?? `${testId}-${option.value}` } as object }} />}
              label={
                cards ? (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                    {words}
                    {option.preview !== undefined && (
                      <Box aria-hidden="true" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        {option.preview}
                      </Box>
                    )}
                  </Box>
                ) : (
                  words
                )
              }
              data-chosen={cards ? option.value === value : undefined}
              sx={
                cards
                  ? {
                      mx: 0,
                      p: 1,
                      gap: 1,
                      borderRadius: 1,
                      border: "1px solid",
                      borderColor: option.value === value ? "primary.main" : "divider",
                    }
                  : undefined
              }
            />
          );
        })}
      </RadioGroup>
      {help !== undefined && (
        <Typography id={helpId} variant="caption" color="text.secondary" data-testid={`${testId}-help`} sx={{ display: "block" }}>
          {help}
        </Typography>
      )}
    </Box>
  );
}

export default RadioGroupField;
