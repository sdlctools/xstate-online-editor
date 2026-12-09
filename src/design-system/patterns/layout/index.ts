/**
 * **The Layout patterns' public surface** — a block or a screen imports
 * this section's patterns from here and nowhere deeper: `SplitPanes`,
 * `InspectorPanel`, `DetailTabs`. The reference is
 * `docs/design/sections/patterns/layout.md`.
 */
export * from "./SplitPanes";
export * from "./InspectorPanel";
export * from "./DetailTabs";
export type { LayoutTab } from "./tabState";
