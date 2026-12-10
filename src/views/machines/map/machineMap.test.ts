import { describe, expect, it } from "vitest";

import {
  MAP_DX,
  MAP_DY,
  MAP_EDGE_LABEL_FONT,
  MAP_EDGE_LABEL_MIN_K,
  MAP_INITIAL_K,
  MAP_PAD_X,
  MAP_PAD_Y,
  MAP_VIEW_MAX_K,
  centerView,
  clip,
  fitView,
  mapDots,
  mapEdgePaths,
  mapLabelsIn,
  mapLayoutOf,
  mapLinkLabelAt,
  mapLinkLabelsIn,
  mapLinkPaths,
  mapPathIds,
  mapSize,
  visibleRect,
  zoomViewAt,
  type MapTreeNode,
} from "./machineMap";

type N = MapTreeNode & { children: N[] };
const n = (id: string, children: N[] = [], continues?: boolean): N => ({ id, children, ...(continues === undefined ? {} : { continues }) });

// The chess map's own fixture, as a tree from a root: 1. e4 e5 2. Nf3 (the main line) | 2. Bc4 | 1... c5 2. Nf3.
const tree = n("start", [n("e4", [n("e5", [n("nf3"), n("bc4")]), n("c5", [n("c5nf3")])])]);

const px = (x: number) => MAP_PAD_X + x * MAP_DX;
const py = (y: number) => MAP_PAD_Y + y * MAP_DY;

describe("the map's layout", () => {
  it("gives every line a row, depth a column, and keeps the main line on the top row", () => {
    const layout = mapLayoutOf(tree);
    expect([layout.rows, layout.columns]).toEqual([3, 3]);
    for (const id of ["start", "e4", "e5", "nf3"]) expect(layout.points.get(id)?.y).toBe(0);
    expect(layout.points.get("bc4")).toEqual({ x: 3, y: 1 });
    expect(layout.points.get("c5")).toEqual({ x: 2, y: 2 });
    expect(layout.points.get("c5nf3")).toEqual({ x: 3, y: 2 });
    expect(layout.order.map((node) => node.id)).toEqual(["start", "e4", "e5", "nf3", "bc4", "c5", "c5nf3"]);
    expect(mapSize(layout)).toEqual({ width: 2 * MAP_PAD_X + 3 * MAP_DX, height: 2 * MAP_PAD_Y + 2 * MAP_DY });
  });

  it("gives a node that does not continue a row of its own, its children all below", () => {
    const layout = mapLayoutOf(n("a", [n("b", [n("c"), n("d")], false)]));
    expect(layout.points.get("b")).toEqual({ x: 1, y: 0 });
    expect(layout.points.get("c")).toEqual({ x: 2, y: 1 });
    expect(layout.points.get("d")).toEqual({ x: 2, y: 2 });
  });

  it("draws a straight edge along a row and an elbow down to a side line", () => {
    const layout = mapLayoutOf(tree);
    const edges = mapEdgePaths(layout);
    expect(edges).toContain(`M${px(2)} ${py(0)}H${px(3)}`); // 2. Nf3
    expect(edges).toContain(`M${px(2)} ${py(0)}V${py(1)}H${px(3)}`); // 2. Bc4
    expect(mapEdgePaths(layout, (id) => id === "bc4")).toBe(`M${px(2)} ${py(0)}V${py(1)}H${px(3)}`);
  });

  it("traces the way from the root to a node, and its dots", () => {
    const layout = mapLayoutOf(tree);
    const ids = mapPathIds(layout, ["c5nf3"]);
    expect([...ids].sort()).toEqual(["c5", "c5nf3", "e4", "start"]);
    expect(mapEdgePaths(layout, (id) => ids.has(id))).toBe(
      `M${px(0)} ${py(0)}H${px(1)}` + `M${px(1)} ${py(0)}V${py(2)}H${px(2)}` + `M${px(2)} ${py(2)}H${px(3)}`,
    );
    expect(mapDots(layout, (id) => id === "bc4")).toBe(`M${px(3)} ${py(1)}h0`);
    // Two targets (a parallel state's two leaves): the union of both ways; an unknown id is ignored.
    expect(mapPathIds(layout, ["nf3", "bc4", "nowhere"]).size).toBe(5);
  });

  it("arcs a link up when it runs forward, down when it runs back", () => {
    const layout = mapLayoutOf(tree);
    const forward = mapLinkPaths(layout, [{ source: "start", target: "e5" }]);
    const back = mapLinkPaths(layout, [{ source: "e5", target: "start" }]);
    const controlY = (d: string) => Number(/Q[-\d.]+ ([-\d.]+)/.exec(d)![1]);
    expect(forward.startsWith(`M${px(0)} ${py(0)}Q`)).toBe(true);
    expect(controlY(forward)).toBeLessThan(py(0));
    expect(controlY(back)).toBeGreaterThan(py(0));
    // A link to itself or to a node off the map draws nothing.
    expect(mapLinkPaths(layout, [{ source: "e4", target: "e4" }, { source: "e4", target: "nowhere" }])).toBe("");
  });

  it("writes a link's event at its arc's apex: above an arc that bows up, below one that bows down", () => {
    const layout = mapLayoutOf(tree);
    // start → e5 runs two columns along the top row: a chord of 2 × MAP_DX, bulging MAP_DX / 2 (a quarter of it).
    const bulge = MAP_DX / 2;
    expect(mapLinkLabelAt(layout, { source: "start", target: "e5" })).toEqual({
      x: px(1),
      y: py(0) - bulge / 2 - MAP_EDGE_LABEL_FONT * 0.5,
      below: false,
    });
    expect(mapLinkLabelAt(layout, { source: "e5", target: "start" })).toEqual({
      x: px(1),
      y: py(0) + bulge / 2 + MAP_EDGE_LABEL_FONT * 1.2,
      below: true,
    });
    // The apex is the curve's own midpoint: halfway from the chord's middle to the control point mapLinkPaths draws.
    const [, cy] = /Q[-\d.]+ ([-\d.]+)/.exec(mapLinkPaths(layout, [{ source: "start", target: "e5" }]))!.map(Number);
    expect(py(0) - bulge / 2).toBe((py(0) + cy) / 2);
    expect(mapLinkLabelAt(layout, { source: "e4", target: "e4" })).toBeNull();
    expect(mapLinkLabelAt(layout, { source: "e4", target: "nowhere" })).toBeNull();
  });

  it("labels only the links whose label point is in view, up to a limit", () => {
    const layout = mapLayoutOf(tree);
    const links = [
      { id: "skip", source: "start", target: "e5" },
      { id: "back", source: "c5nf3", target: "e4" },
      { id: "self", source: "e4", target: "e4" },
    ];
    const everything = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
    const all = mapLinkLabelsIn(layout, links, everything);
    expect(all.map((label) => label.link.id)).toEqual(["skip", "back"]);
    expect(all[0]).toMatchObject({ x: px(1), below: false });
    // Only the left half: the skip's apex (column 1) is in it, the return's (column 2) is not.
    expect(mapLinkLabelsIn(layout, links, { ...everything, right: px(1.5) }).map((label) => label.link.id)).toEqual(["skip"]);
    expect(mapLinkLabelsIn(layout, links, everything, 1)).toHaveLength(1);
  });

  it("writes the events at the scale the map opens at", () => {
    expect(MAP_EDGE_LABEL_MIN_K).toBeLessThanOrEqual(MAP_INITIAL_K);
  });

  it("zooms a map view about the pointer, fits and centres it", () => {
    const view = zoomViewAt({ x: 20, y: 10, k: 1 }, 2, 100, 50);
    expect(view).toEqual({ k: 2, x: -60, y: -30 });
    expect((100 - view.x) / view.k).toBe(80);
    expect(zoomViewAt({ x: 0, y: 0, k: MAP_VIEW_MAX_K }, 2, 0, 0).k).toBe(MAP_VIEW_MAX_K);
    expect(fitView(200, 100, 432, 432)).toEqual({ k: 2, x: 16, y: 116 });
    expect(centerView(10, 20, 2, 400, 300)).toEqual({ k: 2, x: 180, y: 110 });
  });

  it("labels only the nodes in view, up to a limit", () => {
    const layout = mapLayoutOf(tree);
    const everything = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
    expect(mapLabelsIn(layout, everything).map((label) => label.node.id)).toEqual(["start", "e4", "e5", "nf3", "bc4", "c5", "c5nf3"]);
    expect(mapLabelsIn(layout, everything)[1]).toMatchObject({ px: px(1), py: py(0) });
    const top = { left: -Infinity, top: py(0) - 1, right: Infinity, bottom: py(0) + 1 };
    expect(mapLabelsIn(layout, top).map((label) => label.node.id)).toEqual(["start", "e4", "e5", "nf3"]);
    expect(mapLabelsIn(layout, everything, 2)).toHaveLength(2);
    expect(visibleRect({ x: 0, y: 0, k: 2 }, 100, 50, 0)).toEqual({ left: -0, top: -0, right: 50, bottom: 25 });
  });

  it("cuts a long label with an ellipsis", () => {
    expect(clip("in-progress", 16)).toBe("in-progress");
    expect(clip("Another child state", 16)).toBe("Another child s…");
  });

  it("lays out a lone root without dividing by nothing", () => {
    const layout = mapLayoutOf(n("only"));
    expect([layout.rows, layout.columns]).toEqual([1, 0]);
  });
});
