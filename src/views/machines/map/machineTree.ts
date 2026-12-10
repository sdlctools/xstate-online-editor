/**
 * **A machine as a tree**, for the map (`machineMap.ts` lays it out, `MachineMap.tsx` draws it): the shape the chess
 * app's map gives a game — a main line along the top row, side lines dropping below where they branch off.
 *
 * Read off a statechart's model (`chartOf`) and its main path (`resolveMainPath`, the Linear view's: the root's
 * `meta.mainPath`, else the states tagged `main`, else each state's first transition):
 *
 * 1. **The root** is the machine's initial state; **the main line** follows it with the main path's states in their
 *    order (the initial state not again), each the first child of the one before — the top row. The last one does
 *    not continue: whatever hangs from it drops below.
 * 2. **Substates**, under each state placed (main ones first, then the rest as they are placed): a compound state's
 *    initial child, then its other children in document order, as **one line**; a parallel state's regions, **a line
 *    each**. A nested state's own substates hang from it the same way, recursively.
 * 3. **Branches**: a breadth-first walk of the transitions, from the states placed in that order; a transition to a
 *    state not yet placed places it (or, for a deeper target, its highest ancestor not yet placed, with its
 *    substates) as a child of the transition's source. Each state appears once, at its first discovery.
 * 4. A state nothing reaches hangs from the root, marked `unreached` (its edge is drawn as a link, not a line).
 * 5. **Links**: every other transition between two placed states — a return, a skip ahead, a cycle — is drawn as a
 *    faint dashed arc from dot to dot, not as a tree edge. A self-transition, and the root's own (they apply in any
 *    state), are not drawn.
 */
import type { Chart, ChartEdge, ChartNode, ChartNodeKind } from "../playground/chartModel";
import { resolveMainPath, type MainPathSource } from "../linear/linearModel";
import type { MapLink } from "./machineMap";

/** How a state came to its place: on the main line, a substate, a branch (by a transition), or reached by nothing. */
export type MachineTreeRole = "main" | "sub" | "branch" | "unreached";

export type MachineTreeNode = {
  /** The state's id (`machine.state.child`). */
  id: string;
  key: string;
  kind: ChartNodeKind;
  role: MachineTreeRole;
  children: MachineTreeNode[];
  continues?: boolean;
  /** The transitions the edge into it stands for (from its tree parent): none for a substate's structural edge. */
  edges: ChartEdge[];
};

export type MachineLink = MapLink & { id: string; label: string[] };

export type MachineTree = {
  root: MachineTreeNode;
  /** Every node by state id. */
  nodes: ReadonlyMap<string, MachineTreeNode>;
  /** The main line's state ids, the root first. */
  mainLine: string[];
  source: MainPathSource;
  links: MachineLink[];
};

/** The machine's tree (see the header). */
export function machineTreeOf(chart: Chart, options: { mainPath?: readonly string[] } = {}): MachineTree {
  const byId = new Map(chart.nodes.map((n) => [n.id, n]));
  const chartRoot = byId.get(chart.rootId)!;
  const nodes = new Map<string, MachineTreeNode>();
  const treeEdges = new Set<string>();

  const make = (chartNode: ChartNode, role: MachineTreeRole, edges: ChartEdge[] = []): MachineTreeNode => {
    const node: MachineTreeNode = { id: chartNode.id, key: chartNode.key, kind: chartNode.kind, role, children: [], edges };
    nodes.set(node.id, node);
    for (const e of edges) treeEdges.add(e.id);
    return node;
  };
  /** The transitions straight from `source` to `target`: what a tree edge between them stands for. */
  const between = (source: string, target: string) => chart.edges.filter((e) => e.source === source && e.target === target);
  const ancestorsOf = (id: string): string[] => {
    const out: string[] = [];
    for (let p = byId.get(id)?.parent ?? null; p !== null; p = byId.get(p)?.parent ?? null) out.push(p);
    return out;
  };
  const isUnder = (id: string, ancestor: string) => ancestorsOf(id).includes(ancestor);

  // A machine with no states: the root alone.
  const top = chartRoot.children;
  if (top.length === 0) {
    const root = make(chartRoot, "main");
    return { root, nodes, mainLine: [root.id], source: "auto", links: [] };
  }

  // 1. The main line.
  const initial = top.find((id) => byId.get(id)!.initial) ?? top[0];
  const { source, ids } = resolveMainPath(chart, options);
  const mainLine = [initial, ...ids.filter((id) => id !== initial)].filter((id, i, all) => all.indexOf(id) === i);
  const mainNodes: MachineTreeNode[] = [];
  for (const [i, id] of mainLine.entries()) {
    const previous = mainNodes[i - 1];
    let edges: ChartEdge[] = [];
    if (previous !== undefined) {
      edges = between(previous.id, id);
      // The main path may move on from a substate or into one: the first such transition labels the edge.
      if (edges.length === 0) {
        const inner = chart.edges.find(
          (e) => (e.source === previous.id || isUnder(e.source, previous.id)) && (e.target === id || isUnder(e.target, id)),
        );
        edges = inner === undefined ? [] : [inner];
      }
    }
    const node = make(byId.get(id)!, "main", edges);
    previous?.children.push(node);
    mainNodes.push(node);
  }
  mainNodes[mainNodes.length - 1].continues = false;

  // 2. Substates, as lines; each placed node is queued (in placing order) for the breadth-first walk.
  const queue: MachineTreeNode[] = [];
  const placeSubs = (node: MachineTreeNode) => {
    queue.push(node);
    const chartNode = byId.get(node.id)!;
    const free = chartNode.children.filter((id) => !nodes.has(id));
    if (free.length === 0) return;
    let lines: MachineTreeNode[][];
    if (chartNode.kind === "parallel") {
      lines = free.map((id) => [make(byId.get(id)!, "sub")]);
    } else {
      const ordered = [...free.filter((id) => byId.get(id)!.initial), ...free.filter((id) => !byId.get(id)!.initial)];
      const line = ordered.map((id, i) => make(byId.get(id)!, "sub", i === 0 ? [] : between(ordered[i - 1], id)));
      for (let i = 1; i < line.length; i += 1) line[i - 1].children.push(line[i]);
      lines = [line];
    }
    node.children.push(...lines.map((line) => line[0]));
    // Each state on each line, its own substates.
    for (const line of lines) for (const sub of line) placeSubs(sub);
  };
  for (const node of mainNodes) placeSubs(node);

  // 3. Branches, breadth-first.
  const highestFree = (id: string): string => {
    let at = id;
    for (let p = byId.get(at)?.parent ?? null; p !== null && p !== chartRoot.id && !nodes.has(p); p = byId.get(p)?.parent ?? null) at = p;
    return at;
  };
  let walked = 0;
  const walkBranches = () => {
    for (; walked < queue.length; walked += 1) {
      const from = queue[walked];
      for (const e of chart.edges) {
        if (e.source !== from.id || nodes.has(e.target)) continue;
        const id = highestFree(e.target);
        const branch = make(byId.get(id)!, "branch", id === e.target ? between(from.id, id) : [e]);
        from.children.push(branch);
        placeSubs(branch);
      }
    }
  };
  walkBranches();

  // 4. What nothing reached hangs from the root.
  const root = mainNodes[0];
  for (const id of top) {
    if (nodes.has(id)) continue;
    const node = make(byId.get(id)!, "unreached");
    root.children.push(node);
    placeSubs(node);
    walkBranches();
  }

  // 5. Links.
  const links: MachineLink[] = chart.edges
    .filter((e) => !treeEdges.has(e.id) && e.source !== e.target && nodes.has(e.source) && nodes.has(e.target))
    .map((e) => ({ id: e.id, source: e.source, target: e.target, label: e.label }));

  return { root, nodes, mainLine, source, links };
}

/** The line written under an edge: the first transition's event and condition, `+N` for the others it stands for. */
export function edgeText(node: MachineTreeNode): string | null {
  const [first, ...rest] = node.edges;
  if (first === undefined) return null;
  return `${first.label.join(" ")}${rest.length > 0 ? ` +${rest.length}` : ""}`;
}

/**
 * The dashed arcs' events, written as {@link edgeText} writes a tree edge's: **one per source → target pair** (the
 * transitions between the same two states share one arc), the first transition's event and condition, `+N` for the
 * others. Each entry is the pair's first link, in the order the links come.
 */
export function linkTexts(links: readonly MachineLink[]): { link: MachineLink; text: string }[] {
  const pairs = new Map<string, MachineLink[]>();
  for (const link of links) {
    const key = JSON.stringify([link.source, link.target]);
    const pair = pairs.get(key);
    if (pair === undefined) pairs.set(key, [link]);
    else pair.push(link);
  }
  return [...pairs.values()].map(([first, ...rest]) => ({
    link: first,
    text: `${first.label.join(" ")}${rest.length > 0 ? ` +${rest.length}` : ""}`,
  }));
}

/**
 * The event that takes the machine to `id` now: a user event of a transition from an active state into `id` (or a
 * state inside it) that the actor would take (`canSend`). `null` when there is none.
 */
export function eventLeadingTo(chart: Chart, active: ReadonlySet<string>, id: string, canSend: (event: string) => boolean): string | null {
  const byId = new Map(chart.nodes.map((n) => [n.id, n]));
  const reaches = (target: string) => {
    for (let at: string | null = target; at !== null; at = byId.get(at)?.parent ?? null) if (at === id) return true;
    return false;
  };
  if (active.has(id)) return null;
  for (const e of chart.edges) {
    if (e.sendable === undefined || !active.has(e.source) || !reaches(e.target)) continue;
    if (canSend(e.sendable)) return e.sendable;
  }
  return null;
}
