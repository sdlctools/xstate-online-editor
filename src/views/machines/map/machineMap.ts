/**
 * **The machine map's layout** — ported from the chess app's tree map (`chessapp-analyze-v1/src/lib/treeMap.ts`),
 * generic over a tree of nodes: coordinates and path strings in, nothing rendered here (`MachineMap.tsx` draws
 * them). The tree itself is `machineTree.ts`'s.
 *
 * ## The layout
 *
 * Depth runs left to right — one column per level of the tree — and every **line** (a leaf) gets a row of its own,
 * in the order the tree lists them. A node sits on the row of its **first** child, so `children[0]` continues
 * straight along its parent's row: the main line is the top row, and each side line drops to the rows below the
 * point it branches from, joined by an elbow. One addition to the chess rule: a node that does **not continue**
 * (`continues: false` — the main line's last state) takes a row of its own, so all its children drop below it.
 *
 * ## Why path strings, not elements
 *
 * The edges are grouped into one `d` string per kind (the tree, the other transitions, the path to the current
 * state), and the dots into one per status, so the map is a handful of elements whatever its size.
 */

/** A node of the tree the map draws: its id, its children (the first continues its row), whether it continues. */
export type MapTreeNode = {
  id: string;
  children: readonly MapTreeNode[];
  /** `false`: the node takes a row of its own and every child drops below it. Absent, it continues into `children[0]`. */
  continues?: boolean;
};

/** One node's place on the map: its column (depth) and row. */
export type MapPoint = { x: number; y: number };

export type MapLayout<T extends MapTreeNode = MapTreeNode> = {
  /** Every node's place, by id (the root's at column 0). */
  points: ReadonlyMap<string, MapPoint>;
  root: T;
  /** The deepest column, and the rows (the lines). */
  columns: number;
  rows: number;
  /** Every node, parents before children (pre-order, first child first) — what the paths and labels walk. */
  order: readonly T[];
  /** Each node's parent id, `null` for the root. */
  parents: ReadonlyMap<string, string | null>;
};

/** Units per column and per row, and the margins around the drawing (more above and below: labels and arcs). */
export const MAP_DX = 48;
export const MAP_DY = 18;
export const MAP_PAD_X = 12;
export const MAP_PAD_Y = 24;

/** A place on the map, in drawing units. */
export const mapPixel = (point: MapPoint) => ({
  px: MAP_PAD_X + point.x * MAP_DX,
  py: MAP_PAD_Y + point.y * MAP_DY,
});

/** The drawing's whole size, in drawing units. */
export const mapSize = (layout: MapLayout) => ({
  width: MAP_PAD_X * 2 + layout.columns * MAP_DX,
  height: MAP_PAD_Y * 2 + (layout.rows - 1) * MAP_DY,
});

/** Lay a tree out — once per tree; it does not change as the machine runs. */
export function mapLayoutOf<T extends MapTreeNode>(root: T): MapLayout<T> {
  const order: T[] = [];
  const parents = new Map<string, string | null>();
  const depth = new Map<string, number>();
  // Pre-order, first child first: the order the lines are listed in.
  const stack: [T, string | null, number][] = [[root, null, 0]];
  for (let entry = stack.pop(); entry !== undefined; entry = stack.pop()) {
    const [node, parentId, d] = entry;
    order.push(node);
    parents.set(node.id, parentId);
    depth.set(node.id, d);
    for (let index = node.children.length - 1; index >= 0; index -= 1) {
      stack.push([node.children[index] as T, node.id, d + 1]);
    }
  }

  // A leaf (or a node that does not continue) takes the next row, in pre-order; any other node takes its first
  // child's row, so it is placed after its children — the reverse of the walk above.
  const rowOf = new Map<string, number>();
  let rows = 0;
  for (const node of order) if (node.children.length === 0 || node.continues === false) rowOf.set(node.id, rows++);
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const node = order[index];
    if (!rowOf.has(node.id)) rowOf.set(node.id, rowOf.get(node.children[0].id) ?? 0);
  }

  const points = new Map<string, MapPoint>();
  let columns = 0;
  for (const node of order) {
    const x = depth.get(node.id) ?? 0;
    points.set(node.id, { x, y: rowOf.get(node.id) ?? 0 });
    columns = Math.max(columns, x);
  }
  return { points, root, columns, rows: Math.max(rows, 1), order, parents };
}

/** The edge into `id` from its parent: straight along a row, or an elbow down. `""` for the root. */
export function mapEdgeTo(layout: MapLayout, id: string): string {
  const parentId = layout.parents.get(id) ?? null;
  if (parentId === null) return "";
  const from = mapPixel(layout.points.get(parentId)!);
  const to = mapPixel(layout.points.get(id)!);
  return from.py === to.py ? `M${from.px} ${from.py}H${to.px}` : `M${from.px} ${from.py}V${to.py}H${to.px}`;
}

/** The edges into every node `pick` keeps (all of them by default), as one path string. */
export const mapEdgePaths = (layout: MapLayout, pick: (id: string) => boolean = () => true): string =>
  layout.order
    .filter((node) => pick(node.id))
    .map((node) => mapEdgeTo(layout, node.id))
    .join("");

/** A dot: a zero-length segment, drawn with round caps. */
const dotAt = (layout: MapLayout, id: string): string => {
  const { px, py } = mapPixel(layout.points.get(id)!);
  return `M${px} ${py}h0`;
};

/** The dots of the nodes `pick` keeps, in the tree's order, as one path string. */
export const mapDots = (layout: MapLayout, pick: (id: string) => boolean): string =>
  layout.order
    .filter((node) => pick(node.id))
    .map((node) => dotAt(layout, node.id))
    .join("");

/** The nodes on the way from the root to each of `targets` (the root and the targets included). */
export function mapPathIds(layout: MapLayout, targets: Iterable<string>): Set<string> {
  const ids = new Set<string>();
  for (const target of targets) {
    if (!layout.points.has(target)) continue;
    for (let id: string | null = target; id !== null && !ids.has(id); id = layout.parents.get(id) ?? null) ids.add(id);
  }
  return ids;
}

/** A transition the tree does not hold (a return, a skip, a cycle): drawn from one dot to the other. */
export type MapLink = { source: string; target: string };

/**
 * The links as curves, one path string: each a quadratic arc from the source's dot to the target's, bulging to the
 * left of its way — **up** when it runs forward (left to right), **down** when it runs back — so a return and a skip
 * between the same two states never lie on each other, and neither on the row's own line.
 */
export function mapLinkPaths(layout: MapLayout, links: readonly MapLink[]): string {
  const out: string[] = [];
  for (const link of links) {
    const arc = linkArc(layout, link);
    if (arc === null) continue;
    out.push(`M${arc.from.px} ${arc.from.py}Q${round(arc.cx)} ${round(arc.cy)} ${arc.to.px} ${arc.to.py}`);
  }
  return out.join("");
}

/** A link's arc: its ends and its control point (see {@link mapLinkPaths}); `null` when it can't be drawn. */
function linkArc(layout: MapLayout, link: MapLink) {
  const a = layout.points.get(link.source);
  const b = layout.points.get(link.target);
  if (a === undefined || b === undefined) return null;
  const from = mapPixel(a);
  const to = mapPixel(b);
  const dx = to.px - from.px;
  const dy = to.py - from.py;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  const bulge = Math.min(length * 0.25, MAP_DY * 1.5);
  const cx = (from.px + to.px) / 2 + (dy / length) * bulge;
  const cy = (from.py + to.py) / 2 - (dx / length) * bulge;
  return { from, to, cx, cy };
}

/**
 * Where a link's event is written: at the arc's apex — its midpoint, halfway from the chord's middle to the control
 * point — **above** the arc when it bows up (runs forward), **below** it when it bows down (runs back), so the text
 * sits outside the curve rather than on the lines inside it. `x`, `y` are the text's anchor (its middle, on its
 * baseline); `null` for a link {@link mapLinkPaths} does not draw.
 */
export function mapLinkLabelAt(layout: MapLayout, link: MapLink): { x: number; y: number; below: boolean } | null {
  const arc = linkArc(layout, link);
  if (arc === null) return null;
  const x = (arc.from.px + arc.to.px) / 4 + arc.cx / 2;
  const apexY = (arc.from.py + arc.to.py) / 4 + arc.cy / 2;
  const below = arc.cy > (arc.from.py + arc.to.py) / 2;
  const y = below ? apexY + MAP_EDGE_LABEL_FONT * 1.2 : apexY - MAP_EDGE_LABEL_FONT * 0.5;
  return { x: round(x), y: round(y), below };
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * A map viewport's view (the tab's and the full-screen one's): the drawing translated by `x`, `y` and scaled by `k`,
 * in screen pixels — what the mouse moves (a drag pans, the wheel zooms about the pointer). Pure, so the arithmetic
 * is tested rather than eyeballed.
 */
export type MapView = { x: number; y: number; k: number };

/** The scale a map viewport opens at: readable, since the states are written on it by default. */
export const MAP_INITIAL_K = 2.5;

/** How far a map viewport zooms, out and in. */
const MAP_VIEW_MIN_K = 0.05;
export const MAP_VIEW_MAX_K = 8;

const clampK = (k: number) => Math.min(MAP_VIEW_MAX_K, Math.max(MAP_VIEW_MIN_K, k));

/** Zoom by `factor` keeping the screen point `cx`, `cy` fixed under the pointer. */
export const zoomViewAt = (view: MapView, factor: number, cx: number, cy: number): MapView => {
  const k = clampK(view.k * factor);
  const ratio = k / view.k;
  return { k, x: cx - (cx - view.x) * ratio, y: cy - (cy - view.y) * ratio };
};

/** The whole drawing (`width` × `height`) fitted and centred in a `vw` × `vh` viewport. */
export const fitView = (width: number, height: number, vw: number, vh: number, margin = 16): MapView => {
  const k = clampK(Math.min((vw - 2 * margin) / Math.max(width, 1), (vh - 2 * margin) / Math.max(height, 1)));
  return { k, x: (vw - width * k) / 2, y: (vh - height * k) / 2 };
};

/** The drawing's point `px`, `py` in the middle of the viewport, at scale `k`. */
export const centerView = (px: number, py: number, k: number, vw: number, vh: number): MapView => ({
  k,
  x: vw / 2 - px * k,
  y: vh / 2 - py * k,
});

/**
 * The map's labels: each state's name just above its dot, in the drawing's own units, so it scales with the view —
 * at 100% too small to read, from about 2.5× comfortable. Below {@link MAP_LABEL_MIN_K} none are drawn.
 *
 * The events, smaller and in monospace, under the line into each state and at each dashed arc's apex, from
 * {@link MAP_EDGE_LABEL_MIN_K}: 2, where their 3 units are 6 screen pixels, about the smallest monospace that still
 * reads — below the opening scale ({@link MAP_INITIAL_K}, 2.5: 7.5 px), so a reader sees them as the map opens and
 * keeps them for one step of the zoom-out button (÷ 1.25).
 */
export const MAP_LABEL_FONT = 4.5;
export const MAP_LABEL_MIN_K = 1.5;
export const MAP_EDGE_LABEL_FONT = 3;
export const MAP_EDGE_LABEL_MIN_K = 2;
/** The longest name and event written whole; longer ones end in an ellipsis (the whole one in the label's title). */
export const MAP_LABEL_CHARS = 16;
export const MAP_EDGE_LABEL_CHARS = 24;
/** The most labels drawn at once — a guard for a wide view of a huge tree. */
const MAP_LABEL_LIMIT = 2000;

/** `text` cut to `max` characters, an ellipsis ending a cut one. */
export const clip = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1)}…`);

/** One label: the node, and where its dot is. */
export type MapLabel<T extends MapTreeNode = MapTreeNode> = { node: T; px: number; py: number };

/**
 * The nodes whose dots fall inside `rect` (drawing coordinates), in the tree's order, at most `limit` of them — only
 * what is on screen is written, so a big tree costs what is visible, not what exists.
 */
export function mapLabelsIn<T extends MapTreeNode>(
  layout: MapLayout<T>,
  rect: { left: number; top: number; right: number; bottom: number },
  limit = MAP_LABEL_LIMIT,
): MapLabel<T>[] {
  const labels: MapLabel<T>[] = [];
  for (const node of layout.order) {
    const { px, py } = mapPixel(layout.points.get(node.id)!);
    if (px < rect.left || px > rect.right || py < rect.top || py > rect.bottom) continue;
    labels.push({ node, px, py });
    if (labels.length >= limit) break;
  }
  return labels;
}

/** One link's label: the link, and where its text goes ({@link mapLinkLabelAt}). */
export type MapLinkLabel<L extends MapLink = MapLink> = { link: L; x: number; y: number; below: boolean };

/**
 * The links whose label point falls inside `rect` (drawing coordinates), in their order, at most `limit` of them —
 * an arc is on screen, for its label, when the place its text goes is ({@link mapLabelsIn}'s rule for the dots).
 */
export function mapLinkLabelsIn<L extends MapLink>(
  layout: MapLayout,
  links: readonly L[],
  rect: { left: number; top: number; right: number; bottom: number },
  limit = MAP_LABEL_LIMIT,
): MapLinkLabel<L>[] {
  const labels: MapLinkLabel<L>[] = [];
  for (const link of links) {
    const at = mapLinkLabelAt(layout, link);
    if (at === null || at.x < rect.left || at.x > rect.right || at.y < rect.top || at.y > rect.bottom) continue;
    labels.push({ link, ...at });
    if (labels.length >= limit) break;
  }
  return labels;
}

/** What of the drawing a view shows, in drawing coordinates, with a margin. */
export const visibleRect = (view: MapView, vw: number, vh: number, margin = 20) => ({
  left: -view.x / view.k - margin,
  top: -view.y / view.k - margin,
  right: (vw - view.x) / view.k + margin,
  bottom: (vh - view.y) / view.k + margin,
});
