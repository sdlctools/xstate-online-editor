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
        // Read per container under INCLUDE_CHILDREN (on the graph alone it is ignored): a depth-first search from
        // the states in the order written (the initial marker first), so the initial state comes first and
        // back-transitions are drawn as such. Not MODEL_ORDER nor considerModelOrder: since ELK 0.12.2 a nested
        // graph under INCLUDE_CHILDREN refuses them (eclipse-elk/elk#1241); DFS_NODE_ORDER is allowed there.
        "elk.layered.cycleBreaking.strategy": "DFS_NODE_ORDER",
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

/** Lay a chart out; every position absolute. */
export async function layoutChart(chart: Chart): Promise<ChartLayout> {
  const out = await elk.layout(elkGraphOf(chart));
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
  return { width: out.width ?? 0, height: out.height ?? 0, nodes, edges, inits };
}
