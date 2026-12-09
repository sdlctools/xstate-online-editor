import { useId, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";

import type { VisibleLabel } from "../../a11y";

/** One choice: its value and its words (the button's text and its name). */
export type SegmentedToggleOption<V extends string = string> = { value: V; label: VisibleLabel };

export type SegmentedToggleProps<V extends string = string> = {
  options: readonly SegmentedToggleOption<V>[];
  value: V;
  /** Called on a real change only: a click on the pressed button is swallowed, so one is always on. */
  onChange: (value: V) => void;
  /** The group's accessible name ("Units"). */
  ariaLabel: string;
  size?: "small" | "medium";
  /** Stretch over the row (a form's), the buttons sharing it, rather than size to the words. */
  fullWidth?: boolean;
  disabled?: boolean;
  /** A caption under it, describing the group (`aria-describedby`): what the choice changes. Absent, none. */
  help?: ReactNode;
  /** The group's test id; an option `<testId>-<value>`, the help `<testId>-help`. */
  testId: string;
};

/**
 * **Two or three words side by side, one of them on** — an exclusive
 * `ToggleButtonGroup` of word buttons that is never empty: pressing the one
 * already on changes nothing. MUI's group is one tab stop; the arrow keys
 * move between the buttons. The icon-only sibling is `ViewToggle`
 * (`components/toolbars`).
 */
function SegmentedToggle<V extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "small",
  fullWidth = false,
  disabled = false,
  help,
  testId,
}: SegmentedToggleProps<V>) {
  const helpId = useId();
  const group = (
    <ToggleButtonGroup
      value={value}
      exclusive
      size={size}
      fullWidth={fullWidth}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-describedby={help === undefined ? undefined : helpId}
      data-testid={testId}
      onChange={(_event, next: V | null) => {
        if (next !== null) onChange(next);
      }}
    >
      {options.map((option) => (
        <ToggleButton key={option.value} value={option.value} data-testid={`${testId}-${option.value}`} sx={{ textTransform: "none", py: 0.25, px: 1.25 }}>
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
  if (help === undefined) return group;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: fullWidth ? "stretch" : "flex-start" }}>
      {group}
      <Typography id={helpId} variant="caption" color="text.secondary" data-testid={`${testId}-help`} sx={{ mt: 1 }}>
        {help}
      </Typography>
    </Box>
  );
}

export default SegmentedToggle;
