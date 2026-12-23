import { describe, expect, it } from "vitest";

import {
  GRAPH_ZOOM_MAX,
  GRAPH_ZOOM_MIN,
  INITIAL_GRAPH_ZOOMS,
  clampZoom,
  fitZoom,
  scaleOf,
  stepZoom,
  zoomPercent,
  zoomScrollAt,
} from "./graphZoom";

describe("the Graph tab's zoom", () => {
  it("keeps a scale within its limits", () => {
    expect(clampZoom(0.01)).toBe(GRAPH_ZOOM_MIN);
    expect(clampZoom(50)).toBe(GRAPH_ZOOM_MAX);
    expect(clampZoom(0.5)).toBe(0.5);
  });

  it("steps by ×1.25, and back again to the same scale, up to the limits", () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(0.8);
    expect(stepZoom(stepZoom(1, -1), 1)).toBe(1);
    expect(stepZoom(stepZoom(stepZoom(1, 1), 1), -1)).toBe(1.25);
    expect(stepZoom(1.9, 1)).toBe(GRAPH_ZOOM_MAX);
    expect(stepZoom(0.11, -1)).toBe(GRAPH_ZOOM_MIN);
  });

  it("writes the scale as a whole percentage", () => {
    expect(zoomPercent(1)).toBe(100);
    expect(zoomPercent(0.8)).toBe(80);
    expect(zoomPercent(0.12345)).toBe(12);
  });

  it("zooms about a point: the diagram's point under it stays under it", () => {
    const scroll = { left: 300, top: 120 };
    const [k, next, px, py] = [1, 1.6, 250, 90];
    const before = { x: (scroll.left + px) / k, y: (scroll.top + py) / k };
    const after = zoomScrollAt(scroll, k, next, px, py);
    expect((after.left + px) / next).toBeCloseTo(before.x);
    expect((after.top + py) / next).toBeCloseTo(before.y);
    // Out again from there: back to where it started.
    const back = zoomScrollAt(after, next, k, px, py);
    expect(back.left).toBeCloseTo(scroll.left);
    expect(back.top).toBeCloseTo(scroll.top);
  });

  it("zooms about the top-left corner without scrolling", () => {
    expect(zoomScrollAt({ left: 0, top: 0 }, 1, 2, 0, 0)).toEqual({ left: 0, top: 0 });
  });

  it("fits the whole diagram, by its tighter side, never above 100% nor under the limit", () => {
    // Twice as wide as the pane, a little taller: the width decides.
    expect(fitZoom(2000, 600, 1000, 500)).toBe(0.5);
    // Three times as tall: the height decides.
    expect(fitZoom(800, 1500, 1000, 500)).toBeCloseTo(0.3333, 4);
    expect(fitZoom(800, 1500, 1000, 500) * 1500).toBeLessThanOrEqual(500);
    // Smaller than the pane: its own size.
    expect(fitZoom(300, 200, 1000, 500)).toBe(1);
    // Huge: the limit.
    expect(fitZoom(100_000, 600, 1000, 500)).toBe(GRAPH_ZOOM_MIN);
    // Not measured yet: its own size.
    expect(fitZoom(0, 0, 1000, 500)).toBe(1);
    expect(fitZoom(2000, 600, 0, 0)).toBe(1);
  });

  it("reads a level as a scale: a number as itself, fit from the sizes", () => {
    const content = { width: 2000, height: 600 };
    const pane = { width: 1000, height: 500 };
    expect(scaleOf(1.25, content, pane)).toBe(1.25);
    expect(scaleOf("fit", content, pane)).toBe(0.5);
  });

  it("starts the Linear and Flow views at their size and the statechart fitted", () => {
    expect(INITIAL_GRAPH_ZOOMS).toEqual({ linear: 1, flow: 1, statechart: "fit" });
  });
});
