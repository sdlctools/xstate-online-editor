import type { ReactNode } from "react";
import Box from "@mui/material/Box";

export type ActionBarProps = {
  /** The actions — `IconAction`s, buttons, a switch. */
  children: ReactNode;
  /** A rule on one side of the row — `top` over a panel's foot, `bottom` under a header. */
  divider?: "top" | "bottom" | "none";
  /**
   * Where the actions gather. `space-between` spreads them; an item with
   * `marginInlineStart: auto` still pushes. `fill` shares the row out: every
   * action as wide as the others, on one line (a side column's Edit · Delete).
   */
  justify?: "start" | "end" | "space-between" | "fill";
  /** Tighter gaps, for a row of icons. */
  dense?: boolean;
  /** Its accessible name — given one, it is a `toolbar`. */
  ariaLabel?: string;
  testId: string;
};

/**
 * **A row of actions** — an editor's controls, a compact
 * toolbar, a panel's foot: wrapping, vertically centred, with an optional
 * rule on one side. Named, it is a `role="toolbar"`. `justify="fill"`
 * shares the row out evenly — the foot of a side column
 * (Edit · Delete, Discard · Save).
 */
function ActionBar({ children, divider = "none", justify = "start", dense = false, ariaLabel, testId }: ActionBarProps) {
  const fill = justify === "fill";
  const justifyContent = { start: "flex-start", end: "flex-end", "space-between": "space-between", fill: "stretch" }[justify];
  return (
    <Box
      role={ariaLabel === undefined ? undefined : "toolbar"}
      aria-label={ariaLabel}
      data-testid={testId}
      sx={{
        display: "flex",
        alignItems: "center",
        flexWrap: fill ? "nowrap" : "wrap",
        justifyContent,
        gap: dense ? 0.25 : fill ? 2 : 1,
        ...(fill && { "& > *": { flex: "1 1 0", minWidth: 0 } }),
        flexShrink: 0,
        ...(divider === "top" && { pt: 1, borderTop: "1px solid", borderColor: "divider" }),
        ...(divider === "bottom" && { pb: 1, borderBottom: "1px solid", borderColor: "divider" }),
      }}
    >
      {children}
    </Box>
  );
}

export default ActionBar;
