/**
 * **The Charts section's public surface** — figures drawn in plain SVG. A
 * screen imports this section's components from here and nowhere deeper. The
 * reference is `docs/design/sections/charts.md`; the colours are the theme's
 * (`seriesColor`, `paletteVar` in `design-system/theme`).
 */
export * from "./SeriesChart";
export * from "./Sparkline";
export * from "./StackedChart";
export * from "./ShareBars";
