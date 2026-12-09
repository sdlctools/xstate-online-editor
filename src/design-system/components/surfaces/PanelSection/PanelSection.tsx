import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

export type PanelSectionProps = {
  /** The part's heading, in `subtitle2`. */
  title: ReactNode;
  /**
   * The heading's level: `2` (the default) in a panel with no title of its
   * own (a settings tab's body, the facts under a preview), `3` under a
   * titled `Panel`'s `h2`.
   */
  level?: 2 | 3;
  /** The part's contents, in a column 12 px apart. */
  children: ReactNode;
  /** The part's test id; its heading is `<testId>-title`. */
  testId: string;
};

/**
 * **A titled part inside a panel**: a heading in `subtitle2` 8 px over its
 * contents — a settings tab's "Colour profile" under its first choices, a
 * second set of facts under the first. A panel's own title is `Panel`'s
 * `title`; this is a part of what it holds. Lighter than the forms section's
 * `SettingsSection` (an overline over a divider, a named `section`, foldable),
 * which is for a settings screen's groups of fields.
 */
function PanelSection({ title, level = 2, children, testId }: PanelSectionProps) {
  return (
    <Box data-testid={testId}>
      <Typography component={level === 2 ? "h2" : "h3"} variant="subtitle2" data-testid={`${testId}-title`} sx={{ mb: 1 }}>
        {title}
      </Typography>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>{children}</Box>
    </Box>
  );
}

export default PanelSection;
