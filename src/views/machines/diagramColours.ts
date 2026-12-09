import type { Theme } from "@mui/material/styles";

import { paletteVar } from "../../design-system/theme";

/**
 * **The diagrams' colours, from the theme** — CSS variables under the app's theme (so they follow light and dark and
 * every theme), applied through `style` (a `var()` resolves there, never in an SVG presentation attribute):
 * the current state in the primary colour, where the last move came from and the move itself in the warning colour,
 * the lit edges in the primary colour, the rest faint.
 */
export const diagramColours = (theme: Theme) => ({
  text: paletteVar(theme, "text.primary"),
  muted: paletteVar(theme, "text.secondary"),
  nodeFill: paletteVar(theme, "background.paper"),
  nodeStroke: paletteVar(theme, "text.secondary"),
  separator: paletteVar(theme, "divider"),
  current: paletteVar(theme, "primary.main"),
  currentFill: paletteVar(theme, "action.selected"),
  currentText: paletteVar(theme, "primary.contrastText"),
  previous: paletteVar(theme, "warning.main"),
  last: paletteVar(theme, "warning.main"),
  lit: paletteVar(theme, "primary.main"),
  faint: paletteVar(theme, "divider"),
  parentFill: paletteVar(theme, "background.sunken"),
  labelFill: paletteVar(theme, "background.paper"),
  canvas: paletteVar(theme, "background.default"),
  mono: theme.typography.fontFamilyMonospace,
});

export type DiagramColours = ReturnType<typeof diagramColours>;
