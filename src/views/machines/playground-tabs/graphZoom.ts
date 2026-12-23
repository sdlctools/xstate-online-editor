import type { ChartView } from "./GraphTab";

/**
 * **The Graph tab's zoom**, as numbers: the scale a diagram is drawn at, its limits and steps, the scroll that keeps a
 * point still while the scale changes, and the scale that fits a diagram in its pane. Pure, so the arithmetic is
 * tested rather than eyeballed; `useGraphZoom.ts` applies it to the viewport.
 *
 * The Map's view (`../map/machineMap.ts`, `zoomViewAt`, `fitView`) is the same arithmetic over a translation rather
 * than a scroll, with its own limits (up to 8×, the drawing scaled up by default) — so it is mirrored here, not shared.
 */

/** How far the Graph tab zooms out and in. */
export const GRAPH_ZOOM_MIN = 0.1;
export const GRAPH_ZOOM_MAX = 2;
/** How much a button or a key zooms (as the Map's buttons do). */
export const GRAPH_ZOOM_STEP = 1.25;
/** How much one pixel of a Ctrl/⌘ + wheel zooms (as the Map's wheel does): a notch of 100 px is about ×1.16. */
export const GRAPH_WHEEL_ZOOM = 0.0015;
/** How far a pointer may travel and still be a click rather than a drag — the Map's `CLICK_SLOP_PX`. */
export const GRAPH_CLICK_SLOP_PX = 4;

/** A view's zoom: a scale (1 is the diagram's own size), or `"fit"` — the whole diagram in the pane, as it resizes. */
export type GraphZoomLevel = number | "fit";
/** Each view's own zoom, kept by the page for its life. */
export type GraphZooms = Record<ChartView, GraphZoomLevel>;
/**
 * Where a page starts: the Linear and the Flow view at their size, their words readable, the statechart fitted — what the statechart's
 * fit switch, which Fit replaced, started as.
 */
export const INITIAL_GRAPH_ZOOMS: GraphZooms = { linear: 1, flow: 1, statechart: "fit" };

/** `k` within the limits, rounded to a hundredth of a percent so steps there and back land on round numbers. */
export const clampZoom = (k: number): number => Math.round(Math.min(GRAPH_ZOOM_MAX, Math.max(GRAPH_ZOOM_MIN, k)) * 1e4) / 1e4;

/** One step in (`1`) or out (`-1`) from `k`. */
export const stepZoom = (k: number, direction: 1 | -1): number => clampZoom(direction === 1 ? k * GRAPH_ZOOM_STEP : k / GRAPH_ZOOM_STEP);

/** The scale as the toolbar writes it: a whole percentage. */
export const zoomPercent = (k: number): number => Math.round(k * 100);

/**
 * The scroll that keeps the viewport's point `px`, `py` (from its top-left corner, in screen pixels) over the same
 * point of the diagram while the scale goes from `k` to `next`: that point is at `(scroll + p) / k` in the diagram's
 * own units, and must stay at `p` on screen. The browser clamps what is out of range.
 */
export const zoomScrollAt = (
  scroll: { left: number; top: number },
  k: number,
  next: number,
  px: number,
  py: number,
): { left: number; top: number } => ({
  left: ((scroll.left + px) * next) / k - px,
  top: ((scroll.top + py) * next) / k - py,
});

/**
 * The scale that shows the whole diagram (`width` × `height`, its own size) in a `paneWidth` × `paneHeight` pane: the
 * smaller of the two ratios, never above 100% (a small diagram stays at its size) nor under the limit. 1 until both
 * are measured.
 */
export const fitZoom = (width: number, height: number, paneWidth: number, paneHeight: number): number => {
  if (width <= 0 || height <= 0 || paneWidth <= 0 || paneHeight <= 0) return 1;
  // Floored, not rounded: a fitted diagram a fraction of a pixel too big would bring the scrollbars back.
  const k = Math.floor(Math.min(1, paneWidth / width, paneHeight / height) * 1e4) / 1e4;
  return Math.max(GRAPH_ZOOM_MIN, k);
};

/** The scale a level stands for in a pane: a number is itself; `"fit"` is {@link fitZoom}'s. */
export const scaleOf = (
  level: GraphZoomLevel,
  content: { width: number; height: number },
  pane: { width: number; height: number },
): number => (level === "fit" ? fitZoom(content.width, content.height, pane.width, pane.height) : level);
