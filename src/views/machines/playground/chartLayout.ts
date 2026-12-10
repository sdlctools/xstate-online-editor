/**
 * **The statechart's layout**: a chart model (`chartModel.ts`) laid out by ELK's layered algorithm, as the
 * simulator's `LayeredDiagram` does — compound and parallel states as containers holding their children
 * (`INCLUDE_CHILDREN`, so a transition may cross levels), transitions routed orthogonally with their labels placed
 * by ELK, an initial marker (a dot with an arrow) inside each compound state, pointing at its initial state.
 *
 * Every position comes back absolute (ELK gives a node's relative to its parent and an edge's relative to its
 * container), ready to draw.
 */
import ELK, { type ElkExtendedEdge, type ElkNode, type ElkPoint } from "elkjs/lib/elk.bundled.js";

import type { Chart, ChartEdge, ChartNode } from "./chartModel";

export const HEAD_H = 28;
export const ROW_H = 16;
const TITLE_CHAR_W = 7.6;
const ROW_CHAR_W = 6.6;
const LABEL_CHAR_W = 6.6;
const LABEL_LINE_H = 14;
const INIT_SIZE = 12;
const HISTORY_SIZE = 36;

export type Box = { x: number; y: number; width: number; height: number };
export type PlacedNode = Box & { node: ChartNode; depth: number; container: boolean };
export type PlacedEdge = { edge: ChartEdge; points: ElkPoint[]; label: Box | null };
export type PlacedInit = { parent: string; dot: Box; points: ElkPoint[] };
export type ChartLayout = {
  width: number;
  height: number;
  nodes: PlacedNode[];
  edges: PlacedEdge[];
  inits: PlacedInit[];
  /** The containers laid out without model order, to get past an ELK bug (`elkLayoutOf`); empty for most charts. */
  relaxed: string[];
};

const elk = new ELK();
const GRAPH = "__graph";
const initId = (parent: string) => `__init:${parent}`;

/** The rows' and the title's room: what a box must be at least. */
function minimumSize(node: ChartNode): { width: number; height: number; head: number } {
  const rowsW = Math.max(0, ...node.rows.map((r) => r.text.length * ROW_CHAR_W + 20));
  const width = Math.max(120, node.key.length * TITLE_CHAR_W + 28, rowsW);
  const head = HEAD_H + (node.rows.length > 0 ? node.rows.length * ROW_H + 8 : 0);
  return { width, height: head, head };
}

const labelSize = (lines: readonly string[]) => ({
  width: Math.max(...lines.map((l) => l.length)) * LABEL_CHAR_W + 14,
  height: lines.length * LABEL_LINE_H + 6,
});

/** The ELK graph of a chart (exported for the tests). */
export function elkGraphOf(chart: Chart): ElkNode {
  const byId = new Map(chart.nodes.map((n) => [n.id, n]));
  const edges: ElkExtendedEdge[] = [];

  const mk = (node: ChartNode): ElkNode => {
    if (node.kind === "history") return { id: node.id, width: HISTORY_SIZE, height: HISTORY_SIZE };
    const size = minimumSize(node);
    if (node.children.length === 0) return { id: node.id, width: size.width, height: size.height };
    const children: ElkNode[] = [];
    const initial = node.kind === "compound" ? node.children.map((id) => byId.get(id)!).find((c) => c.initial) : undefined;
    if (initial) {
      children.push({ id: initId(node.id), width: INIT_SIZE, height: INIT_SIZE });
      edges.push({ id: `__init-edge:${node.id}`, sources: [initId(node.id)], targets: [initial.id] });
    }
    children.push(...node.children.map((id) => mk(byId.get(id)!)));
    return {
      id: node.id,
      children,
      layoutOptions: {
        // Read per container under INCLUDE_CHILDREN (on the graph alone it is ignored): the states in the order
        // written, so the initial state comes first and back-transitions are drawn as such.
        "elk.layered.cycleBreaking.strategy": "MODEL_ORDER",
        "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
        "elk.padding": `[top=${size.head + 10},left=16,bottom=16,right=16]`,
        "elk.nodeSize.constraints": "[MINIMUM_SIZE]",
        "elk.nodeSize.minimum": `(${size.width}, ${size.head + 30})`,
      },
    };
  };

  const root = mk(byId.get(chart.rootId)!);
  for (const e of chart.edges) {
    const { width, height } = labelSize(e.label);
    edges.push({ id: e.id, sources: [e.source], targets: [e.target], labels: [{ id: `${e.id}::label`, text: e.label.join("\n"), width, height }] });
  }
  return {
    id: GRAPH,
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "RIGHT",
      "elk.hierarchyHandling": "INCLUDE_CHILDREN",
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.layered.spacing.nodeNodeBetweenLayers": "50",
      "elk.spacing.nodeNode": "28",
      "elk.spacing.edgeLabel": "4",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      "elk.padding": "[top=12,left=12,bottom=12,right=12]",
    },
    children: [root],
    edges,
  };
}

const MODEL_ORDER = "elk.layered.considerModelOrder.strategy";

/**
 * The containers a transition enters or leaves through their border (ELK gives each a port on it), outermost and
 * first-written first: every container one end of an edge is inside and the other is not.
 */
export function portedContainers(graph: ElkNode): string[] {
  const parent = new Map<string, string>();
  const order: string[] = [];
  const walk = (n: ElkNode) => {
    for (const c of n.children ?? []) {
      parent.set(c.id, n.id);
      if (c.children?.length) order.push(c.id);
      walk(c);
    }
  };
  walk(graph);
  const ancestors = (id: string) => {
    const out = new Set<string>();
    for (let p = parent.get(id); p !== undefined && p !== graph.id; p = parent.get(p)) out.add(p);
    return out;
  };
  const ported = new Set<string>();
  for (const e of graph.edges ?? []) {
    const a = ancestors(e.sources[0]);
    const b = ancestors(e.targets[0]);
    for (const id of a) if (!b.has(id)) ported.add(id);
    for (const id of b) if (!a.has(id)) ported.add(id);
  }
  return order.filter((id) => ported.has(id));
}

/** The chart's ELK graph with model order off in the given containers. */
function withoutModelOrder(chart: Chart, containers: ReadonlySet<string>): ElkNode {
  const graph = elkGraphOf(chart);
  const walk = (n: ElkNode) => {
    if (containers.has(n.id) && n.layoutOptions) n.layoutOptions = { ...n.layoutOptions, [MODEL_ORDER]: "NONE" };
    (n.children ?? []).forEach(walk);
  };
  walk(graph);
  return graph;
}

/**
 * ELK's output for a chart, and the containers it had to lay out without model order (none, for every chart ELK
 * takes as it is).
 *
 * ELK 0.9.3 throws ("Cannot read properties of undefined (reading 'a')") on a container that has model order on
 * and a port on its border, when its own crossing sweep starts with no crossing: that sweep returns before it
 * records an order, and the port order is then read from the order it never recorded
 * (`LayerSweepCrossingMinimizer.setPortOrderOnParentGraph`). The smallest such chart: `p { a → #x.q }, q`. Only
 * then, model order is turned off in the containers with a port, one more at a time (outermost first) until ELK
 * takes the graph; a chart ELK takes as it is is laid out exactly as it is built.
 */
async function elkLayoutOf(chart: Chart): Promise<{ out: ElkNode; relaxed: string[] }> {
  const graph = elkGraphOf(chart);
  try {
    return { out: await elk.layout(graph), relaxed: [] };
  } catch (error) {
    const relaxed: string[] = [];
    for (const id of portedContainers(graph)) {
      relaxed.push(id);
      try {
        return { out: await elk.layout(withoutModelOrder(chart, new Set(relaxed))), relaxed: [...relaxed] };
      } catch {
        // Not this one alone: keep it off and turn off the next.
      }
    }
    throw error;
  }
}

/** Lay a chart out; every position absolute. */
export async function layoutChart(chart: Chart): Promise<ChartLayout> {
  const { out, relaxed } = await elkLayoutOf(chart);
  const byId = new Map(chart.nodes.map((n) => [n.id, n]));
  const origin = new Map<string, ElkPoint>([[GRAPH, { x: 0, y: 0 }]]);
  const nodes: PlacedNode[] = [];
  const dots = new Map<string, Box>();

  const walk = (parent: ElkNode, ox: number, oy: number, depth: number) => {
    for (const child of parent.children ?? []) {
      const x = ox + (child.x ?? 0);
      const y = oy + (child.y ?? 0);
      origin.set(child.id, { x, y });
      const box = { x, y, width: child.width ?? 0, height: child.height ?? 0 };
      if (child.id.startsWith("__init:")) dots.set(child.id.slice("__init:".length), box);
      else {
        const node = byId.get(child.id);
        if (node) nodes.push({ ...box, node, depth, container: node.children.length > 0 });
      }
      walk(child, x, y, depth + 1);
    }
  };
  walk(out, 0, 0, 0);

  const pointsOf = (e: ElkExtendedEdge): ElkPoint[] => {
    const at = origin.get((e as { container?: string }).container ?? GRAPH) ?? { x: 0, y: 0 };
    return (e.sections ?? []).flatMap((s) => [s.startPoint, ...(s.bendPoints ?? []), s.endPoint]).map((p) => ({ x: p.x + at.x, y: p.y + at.y }));
  };
  const labelOf = (e: ElkExtendedEdge): Box | null => {
    const l = e.labels?.[0];
    if (!l || l.x === undefined || l.y === undefined) return null;
    const at = origin.get((e as { container?: string }).container ?? GRAPH) ?? { x: 0, y: 0 };
    return { x: l.x + at.x, y: l.y + at.y, width: l.width ?? 0, height: l.height ?? 0 };
  };

  const chartEdges = new Map(chart.edges.map((e) => [e.id, e]));
  const edges: PlacedEdge[] = [];
  const inits: PlacedInit[] = [];
  for (const e of out.edges ?? []) {
    if (e.id.startsWith("__init-edge:")) {
      const parent = e.id.slice("__init-edge:".length);
      const dot = dots.get(parent);
      if (dot) inits.push({ parent, dot, points: pointsOf(e) });
      continue;
    }
    const edge = chartEdges.get(e.id);
    if (edge) edges.push({ edge, points: pointsOf(e), label: labelOf(e) });
  }
  return { width: out.width ?? 0, height: out.height ?? 0, nodes, edges, inits, relaxed };
}
