import type { ReactNode } from "react";
import Button from "@mui/material/Button";

import IconAction from "../IconAction/IconAction";

export type ToggleIconActionProps = {
  /** The tooltip and accessible name ("Save", "Save — 3 changes"). */
  label: string;
  /** The icon, `fontSize="small"`. */
  children: ReactNode;
  onClick: () => void;
  /** There is something for it to do (unsaved changes): primary — and, unless `pressed` says otherwise, `aria-pressed`. */
  active: boolean;
  /**
   * What `aria-pressed` says, when it is not `active`: an editor's
   * Save lights up with a change but is pressed while its changes strip is
   * open; `null` when it opens a dialog rather than toggling
   * anything (no `aria-pressed`). Absent, `active`.
   */
  pressed?: boolean | null;
  disabled?: boolean;
  /** The icon while `active`, in place of `children` (☆ → ★). */
  activeIcon?: ReactNode;
  /** The label drawn as words beside the icon — an outlined button rather than an icon alone (a filter's "Favorites"). */
  showLabel?: boolean;
  testId: string;
};

/**
 * **An editor header's Save**, and any action that lights up while
 * it has something to do: primary while `active` (the record is dirty), quiet
 * otherwise, and `aria-pressed` for what it toggles. With `showLabel` its
 * words show beside the icon, and `activeIcon` fills the icon while active —
 * a filter's Favorites (☆ Favorites, ★ while on).
 */
function ToggleIconAction({ label, children, onClick, active, pressed, disabled, activeIcon, showLabel = false, testId }: ToggleIconActionProps) {
  const icon = active && activeIcon !== undefined ? activeIcon : children;
  const ariaPressed = pressed === null ? undefined : (pressed ?? active);
  if (showLabel) {
    return (
      <Button
        variant="outlined"
        color={active ? "primary" : "inherit"}
        startIcon={icon}
        onClick={onClick}
        disabled={disabled}
        aria-pressed={ariaPressed}
        data-testid={testId}
        sx={{ textTransform: "none", flexShrink: 0 }}
      >
        {label}
      </Button>
    );
  }
  return (
    <IconAction
      label={label}
      onClick={onClick}
      pressed={ariaPressed}
      color={active ? "primary" : undefined}
      disabled={disabled}
      testId={testId}
    >
      {icon}
    </IconAction>
  );
}

export default ToggleIconAction;
