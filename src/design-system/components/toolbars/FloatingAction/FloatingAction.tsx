import type { ReactNode } from "react";
import Fab from "@mui/material/Fab";

import type { VisibleLabel } from "../../a11y";
import { linkProps, type LinkTarget } from "../../link";

/**
 * The CSS custom property a shell sets, on an ancestor, to the height of a
 * strip fixed at the window's foot (a footer) — `"36px"`. The design system
 * knows no shell; it only reads this, and counts it as 0 when it is unset.
 */
export const SHELL_FOOTER_HEIGHT_VAR = "--shell-footer-height";

/** How far above the shell's footer (or the window's foot, with none) it floats by default, in px. */
export const FLOATING_ACTION_GAP_PX = 16;

export type FloatingActionProps = {
  /** The button's words ("New project"). */
  label: VisibleLabel;
  icon: ReactNode;
  onClick?: () => void;
  /** Where it goes, when it goes somewhere (the form for a new record). */
  link?: LinkTarget;
  /**
   * `window` (the default): fixed near the window's foot, at its inline end,
   * over the page. `inline`: in its place in the flow (a gallery, a narrow pane).
   */
  placement?: "window" | "inline";
  /**
   * With `placement="window"`, its distance from the window's foot in px.
   * Absent: {@link FLOATING_ACTION_GAP_PX} above the shell's footer — the
   * height in {@link SHELL_FOOTER_HEIGHT_VAR} — or above the foot when there is none.
   */
  offset?: number;
  color?: "primary" | "secondary";
  disabled?: boolean;
  testId: string;
};

/**
 * **The one action of a screen, floating at the window's foot** — a list's
 * "New project": an extended floating button, an icon before the words,
 * fixed above the shell's footer (if it has one) at the line's end (the bottom right in LTR,
 * the bottom left under RTL), or in the flow with `placement="inline"`.
 */
function FloatingAction({
  label,
  icon,
  onClick,
  link,
  placement = "window",
  offset,
  color = "primary",
  disabled = false,
  testId,
}: FloatingActionProps) {
  return (
    <Fab
      variant="extended"
      color={color}
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      sx={[
        { gap: 1, textTransform: "none" },
        placement === "window"
          ? {
              position: "fixed",
              insetBlockEnd: offset ?? `calc(var(${SHELL_FOOTER_HEIGHT_VAR}, 0px) + ${FLOATING_ACTION_GAP_PX}px)`,
              insetInlineEnd: 16,
              zIndex: "speedDial",
            }
          : {},
      ]}
      {...linkProps(link)}
    >
      {icon}
      {label}
    </Fab>
  );
}

export default FloatingAction;
