import type { ReactNode } from "react";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";

/** How much room a panel takes: its padding, the gap between its parts, its title's size. */
export type PanelDensity = "compact" | "standard" | "comfortable";

export type PanelProps = {
  /**
   * The panel's title, over its contents. `standard` and `comfortable`: a
   * heading (`h2`, or `headingLevel`). `compact`: the box's label, not a
   * heading (a toolbar box's "Zoom"). Absent, the contents alone.
   */
  title?: ReactNode;
  /** The title's heading level, where the page's outline needs another than `h2` (`standard` and `comfortable`). Default 2. */
  headingLevel?: 2 | 3 | 4;
  /**
   * `standard` (the default): a side column's panel, 16 px in, its parts
   * 16 px apart. `compact`: a small box in a bar, 12 × 8 px in. `comfortable`:
   * a screen's body (a settings tab), 24 px in and apart.
   */
  density?: PanelDensity;
  /**
   * Names the panel as a `group`, when its title is short for what it holds
   * ("Position (px)" for "The selection's top-left corner, in pixels"): the
   * title is then not read, the group's name says it.
   */
  ariaLabel?: string;
  /** The contents, in a column. */
  children: ReactNode;
  /** The panel's test id; its title is `<testId>-title`. */
  testId: string;
};

const LOOK = {
  compact: { padding: { px: 1.5, py: 1 }, gap: 1.5 },
  standard: { padding: { p: 2 }, gap: 2 },
  comfortable: { padding: { p: 3 }, gap: 3 },
} as const;

/**
 * **A panel**: an outlined paper holding a column of parts — a title, then
 * a form, the facts, the buttons. A workspace's side column is a stack of
 * them; `compact`, the small boxes in a bar under a preview (Zoom, Position);
 * `comfortable`, a settings tab's body. The parts are laid with the panel's
 * gap, so a part needs no margin of its own. Not interactive: a container.
 */
function Panel({ title, headingLevel = 2, density = "standard", ariaLabel, children, testId }: PanelProps) {
  const look = LOOK[density];
  const compact = density === "compact";
  return (
    <Paper
      variant="outlined"
      role={ariaLabel === undefined ? undefined : "group"}
      aria-label={ariaLabel}
      data-testid={testId}
      sx={{ ...look.padding, display: "flex", flexDirection: "column", gap: look.gap, minWidth: 0 }}
    >
      {title === undefined ? null : (
        <Typography
          component={compact ? "div" : `h${headingLevel}`}
          variant={compact ? "body2" : density === "comfortable" ? "h3" : "subtitle2"}
          aria-hidden={ariaLabel === undefined ? undefined : true}
          data-testid={`${testId}-title`}
          sx={{ m: 0, ...(compact ? { fontWeight: 600 } : {}) }}
        >
          {title}
        </Typography>
      )}
      {children}
    </Paper>
  );
}

export default Panel;
