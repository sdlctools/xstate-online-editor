import type { Theme } from "@mui/material/styles";

import { paletteVar } from "../../../design-system/theme";

/** The drawing's look, for every `<svg>` it is drawn in: the theme's colours. */
export const drawingSx = (theme: Theme) => {
  const c = (key: string) => paletteVar(theme, key);
  return {
    display: "block",
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "& .map-tree": { stroke: c("text.secondary") },
    "& .map-link": { stroke: c("text.disabled") },
    "& .map-trail": { stroke: c("primary.main") },
    "& .map-ring": { stroke: c("text.secondary") },
    "& .map-plain": { stroke: c("background.paper") },
    "& .map-visited": { stroke: c("text.secondary") },
    "& .map-active": { stroke: c("primary.main") },
    "& .map-label": {
      fill: c("text.primary"),
      // A halo in the paper colour, painted under the glyphs, so a label stays legible where it crosses a line.
      stroke: c("background.paper"),
      strokeWidth: 1,
      paintOrder: "stroke",
    },
    "& .map-label-active": { fill: c("primary.main"), fontWeight: 700 },
    "& .map-label-live": { fill: c("primary.main"), textDecoration: "underline" },
    "& .map-edge-label": { fill: c("text.secondary"), stroke: c("background.paper"), strokeWidth: 0.8, paintOrder: "stroke" },
    "& .map-hit": { cursor: "pointer", outline: "none" },
    "& .map-hit:hover .map-label": { fill: c("primary.main") },
    "& .map-hit:focus-visible .map-target": { stroke: c("primary.main"), strokeWidth: 0.8 },
    "& .map-here": { fill: c("primary.main"), stroke: c("background.paper") },
  };
};
