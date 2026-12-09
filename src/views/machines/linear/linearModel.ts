/**
 * **The linear view's model**: a machine drawn along its success path. The main path is a line of steps, left to
 * right; under each step, its substates (a compound step's children, nested ones deeper), its other ways out to
 * main steps (back, or skipping ahead), and its **branches** — states off the main path that it leads to, each with
 * its own transitions, a return to a main step marked as one.
 *
 * Read off a statechart's model (`chartOf`, `../playground/chartModel.ts`): plain data, no layout, no React.
 *
 * The main path, in this order:
 * 1. **explicit** — the root's `meta.mainPath` (state ids, paths from the root, or names), when given;
 * 2. **tags** — the states tagged `main`, in document order;
 * 3. **auto** — from the root's initial state, each state's first written transition (a guarded list's first
 *    candidate; `on`, then `onDone`, invoked actors' results, `after`, `always`, as XState orders them) to a
 *    not-yet-visited state of the top level (a deeper target counts as its top-level ancestor), until a final
 *    state or no move; a step's own transitions first, then its substates'. A compound step stays one step.
 */
import type { AnyStateMachine } from "xstate";

import type { Chart, ChartEdge, ChartEdgeKind, ChartNode, ChartNodeKind, ChartRow } from "../playground/chartModel";

/** How the main path was found. */
export type MainPathSource = "explicit" | "tags" | "auto";

/** A transition as the view lists it: its label lines, its ends, the event a reader can send for it. */
export type LinearEdge = {
  id: string;
  label: string[];
  kind: ChartEdgeKind;
  sendable?: string;
  source: string;
  sourceKey: string;
  target: string;
  targetKey: string;
};

/**
 * A state inside a step or a branch: `depth` 1 for a child, 2 for a grandchild…; `parent` the state it is directly
 * in (the step or branch itself at depth 1); its transitions inside the same step.
 */
export type LinearSub = {
  id: string;
  key: string;
  kind: ChartNodeKind;
  depth: number;
  parent: string;
  parentKey: string;
  transitions: LinearEdge[];
  actions: ChartRow[];
};

/** A step's substates at one depth (`level`, 1 for its children), grouped by the state they are directly in. */
export type LinearLevel = { depth: number; groups: { parent: string; parentKey: string; subs: LinearSub[] }[] };

/** Substates (in document order) → their levels: one per depth, each depth's states grouped by parent, in order. */
export function levelsOf(subs: readonly LinearSub[]): LinearLevel[] {
  const levels: LinearLevel[] = [];
  for (const sub of subs) {
    while (levels.length < sub.depth) levels.push({ depth: levels.length + 1, groups: [] });
    const { groups } = levels[sub.depth - 1];
    const group = groups.find((g) => g.parent === sub.parent);
    if (group !== undefined) group.subs.push(sub);
    else groups.push({ parent: sub.parent, parentKey: sub.parentKey, subs: [sub] });
  }
  return levels;
}

/** A transition with no target (actions only) that a reader can send: its line, as the statechart's box writes it. */
const sendableRows = (node: ChartNode): ChartRow[] => node.rows.filter((r) => r.event !== undefined);

/** A step's transition to another main step that isn't the next one: back (a return) or ahead. */
export type LinearExit = LinearEdge & { to: "back" | "ahead" | "self"; mainId: string };

/** A transition out of a branch: back to a main step (`returnTo`), to another branch, or nowhere off the path. */
export type LinearBranchEdge = LinearEdge & { returnTo?: string };

/** A state off the main path, under the column of the first main step that reaches it. */
export type LinearBranch = {
  id: string;
  key: string;
  kind: ChartNodeKind;
  /** The transitions that lead into it from its column (the step, its substates, or the branch it was reached from). */
  entries: LinearEdge[];
  /** The branch it was reached from, when no main step leads to it directly. */
  via: string | null;
  subs: LinearSub[];
  /** Its transitions (and its substates') out of it. */
  transitions: LinearBranchEdge[];
  actions: ChartRow[];
};

export type LinearStep = {
  id: string;
  key: string;
  kind: ChartNodeKind;
  subs: LinearSub[];
  /** Its substates by depth (`levelsOf(subs)`): the Linear view's rows under the main path. */
  levels: LinearLevel[];
  /** The transitions to the next step (from the step or its substates): the connector's labels. */
  next: LinearEdge[];
  exits: LinearExit[];
  /** Transitions to branches drawn in another step's column. */
  elsewhere: LinearEdge[];
  /** Its own transitions with no target (actions only), that a reader can send. */
  actions: ChartRow[];
  branches: LinearBranch[];
};

export type LinearModel = {
  source: MainPathSource;
  steps: LinearStep[];
  /** The deepest level of substates in any step (0 when no step has any): the rows between the path and the branches. */
  depth: number;
  /** States off the path that no main step reaches. */
  unplaced: LinearBranch[];
  /** Transitions of the root (or of a container above the main steps): they apply in any state. */
  global: LinearEdge[];
  /** Their actions-only transitions. */
  globalActions: ChartRow[];
  /** Every state drawn → the id of the main step whose column it is in (unplaced states are not here). */
  column: Record<string, string>;
};

/** The root's `meta.mainPath`, when it is a list of strings. */
export function mainPathMeta(machine: AnyStateMachine): string[] | undefined {
  const meta = machine.root.meta as { mainPath?: unknown } | undefined;
  const path = meta?.mainPath;
  return Array.isArray(path) && path.every((x) => typeof x === "string") ? (path as string[]) : undefined;
}

type Index = { byId: Map<string, ChartNode>; root: ChartNode };

const indexOf = (chart: Chart): Index => {
  const byId = new Map(chart.nodes.map((n) => [n.id, n]));
  return { byId, root: byId.get(chart.rootId)! };
};

/** A path entry → a node: its id, a path from the root (`a.b`), or a name (the first in document order). */
function findNode(chart: Chart, { byId, root }: Index, entry: string): ChartNode | undefined {
  return (
    byId.get(entry) ??
    byId.get(`${root.id}.${entry}`) ??
    chart.nodes.find((n) => n.id !== root.id && n.id.endsWith(`.${entry}`)) ??
    chart.nodes.find((n) => n.id !== root.id && n.key === entry)
  );
}

const ancestorsOf = (index: Index, id: string): string[] => {
  const out: string[] = [];
  let parent = index.byId.get(id)?.parent ?? null;
  while (parent !== null) {
    out.push(parent);
    parent = index.byId.get(parent)?.parent ?? null;
  }
  return out;
};

const isUnder = (index: Index, id: string, ancestor: string) => ancestorsOf(index, id).includes(ancestor);

/** The top-level state (a child of the root) a node is or is under. */
const topOf = (index: Index, id: string): string => {
  const chain = [id, ...ancestorsOf(index, id)];
  return chain[chain.length - 2] ?? id;
};

/** The automatic main path (rule 3). */
function autoPath(chart: Chart, index: Index): string[] {
  const top = index.root.children;
  if (top.length === 0) return [];
  let at = top.find((id) => index.byId.get(id)!.initial) ?? top[0];
  const path = [at];
  for (;;) {
    if (index.byId.get(at)!.kind === "final") break;
    const own = chart.edges.filter((e) => e.source === at);
    const inner = chart.edges.filter((e) => e.source !== at && isUnder(index, e.source, at));
    const visited = new Set(path);
    const move = [...own, ...inner].map((e) => topOf(index, e.target)).find((t) => t !== index.root.id && !visited.has(t));
    if (move === undefined) break;
    path.push(move);
    at = move;
  }
  return path;
}

/** The main path's state ids and how they were found. */
export function resolveMainPath(chart: Chart, options: { mainPath?: readonly string[] } = {}): { source: MainPathSource; ids: string[] } {
  const index = indexOf(chart);
  if (options.mainPath !== undefined && options.mainPath.length > 0) {
    const ids: string[] = [];
    for (const entry of options.mainPath) {
      const node = findNode(chart, index, entry);
      if (node !== undefined && node.id !== index.root.id && !ids.includes(node.id)) ids.push(node.id);
    }
    if (ids.length > 0) return { source: "explicit", ids };
  }
  const tagged = chart.nodes.filter((n) => n.id !== index.root.id && (n.tags ?? []).includes("main")).map((n) => n.id);
  if (tagged.length > 0) return { source: "tags", ids: tagged };
  return { source: "auto", ids: autoPath(chart, index) };
}

/** A node's descendants in document order, with their depth below it. */
function subsOf(index: Index, id: string): { node: ChartNode; depth: number }[] {
  const out: { node: ChartNode; depth: number }[] = [];
  const walk = (parent: string, depth: number) => {
    for (const child of index.byId.get(parent)?.children ?? []) {
      const node = index.byId.get(child)!;
      out.push({ node, depth });
      walk(child, depth + 1);
    }
  };
  walk(id, 1);
  return out;
}

/** The linear model of a chart: the main path resolved (`resolveMainPath`), every other state placed under it. */
export function linearModel(chart: Chart, options: { mainPath?: readonly string[] } = {}): LinearModel {
  const index = indexOf(chart);
  const { source, ids: mainIds } = resolveMainPath(chart, options);
  const mainSet = new Set(mainIds);
  const position = new Map(mainIds.map((id, i) => [id, i]));

  // Who owns each state: a main step (itself, or the nearest main ancestor), a branch's top state, or nobody
  // (the root, a container above the main steps).
  const owner = new Map<string, { main?: string; branch?: string }>();
  const containers = new Set<string>([index.root.id]);
  for (const id of mainIds) for (const a of ancestorsOf(index, id)) if (!mainSet.has(a)) containers.add(a);
  const branchTops: string[] = [];
  for (const node of chart.nodes) {
    if (containers.has(node.id)) continue;
    const chain = [node.id, ...ancestorsOf(index, node.id)];
    const main = chain.find((id) => mainSet.has(id));
    if (main !== undefined) {
      owner.set(node.id, { main });
      continue;
    }
    // Off the path: its top is the highest ancestor that isn't a container.
    const top = [...chain].reverse().find((id) => !containers.has(id))!;
    owner.set(node.id, { branch: top });
    if (top === node.id) branchTops.push(node.id);
  }

  const edge = (e: ChartEdge): LinearEdge => ({
    id: e.id,
    label: e.label,
    kind: e.kind,
    ...(e.sendable !== undefined ? { sendable: e.sendable } : {}),
    source: e.source,
    sourceKey: index.byId.get(e.source)!.key,
    target: e.target,
    targetKey: index.byId.get(e.target)!.key,
  });

  // Place the branches: first those a main step leads to directly (the first step on the path wins), then the rest
  // breadth-first from the branches already placed.
  const column = new Map<string, string>();
  const via = new Map<string, string | null>();
  const queue: string[] = [];
  const byMainOrder = [...chart.edges].sort((a, b) => (position.get(owner.get(a.source)?.main ?? "") ?? Infinity) - (position.get(owner.get(b.source)?.main ?? "") ?? Infinity));
  for (const e of byMainOrder) {
    const from = owner.get(e.source)?.main;
    const to = owner.get(e.target)?.branch;
    if (from === undefined || to === undefined || column.has(to)) continue;
    column.set(to, from);
    via.set(to, null);
    queue.push(to);
  }
  while (queue.length > 0) {
    const b = queue.shift()!;
    for (const e of chart.edges) {
      if (owner.get(e.source)?.branch !== b) continue;
      const to = owner.get(e.target)?.branch;
      if (to === undefined || column.has(to)) continue;
      column.set(to, column.get(b)!);
      via.set(to, b);
      queue.push(to);
    }
  }

  const makeSubs = (id: string, inside: (target: string) => boolean): LinearSub[] =>
    subsOf(index, id).map(({ node, depth }) => ({
      id: node.id,
      key: node.key,
      kind: node.kind,
      depth,
      parent: node.parent!,
      parentKey: index.byId.get(node.parent!)!.key,
      transitions: chart.edges.filter((e) => e.source === node.id && inside(e.target)).map(edge),
      actions: sendableRows(node),
    }));

  const makeBranch = (id: string): LinearBranch => {
    const node = index.byId.get(id)!;
    const from = via.get(id) ?? null;
    const col = column.get(id);
    return {
      id,
      key: node.key,
      kind: node.kind,
      entries: chart.edges
        .filter((e) => owner.get(e.target)?.branch === id)
        .filter((e) => (from === null ? col !== undefined && owner.get(e.source)?.main === col : owner.get(e.source)?.branch === from))
        .map(edge),
      via: from,
      subs: makeSubs(id, (t) => owner.get(t)?.branch === id),
      transitions: chart.edges
        .filter((e) => owner.get(e.source)?.branch === id && owner.get(e.target)?.branch !== id)
        .map((e) => {
          const main = owner.get(e.target)?.main;
          return { ...edge(e), ...(main !== undefined ? { returnTo: main } : {}) };
        }),
      actions: sendableRows(node),
    };
  };

  const steps: LinearStep[] = mainIds.map((id, i) => {
    const node = index.byId.get(id)!;
    const out = chart.edges.filter((e) => owner.get(e.source)?.main === id);
    const nextId = mainIds[i + 1];
    const exits: LinearExit[] = [];
    const elsewhere: LinearEdge[] = [];
    const next: LinearEdge[] = [];
    for (const e of out) {
      const to = owner.get(e.target);
      if (to?.main !== undefined) {
        if (to.main === nextId) next.push(edge(e));
        else if (to.main === id) {
          // Into its own substates from the step itself (from a substate, it is the substate's own transition).
          if (e.source === id) exits.push({ ...edge(e), to: "self", mainId: id });
        } else exits.push({ ...edge(e), to: (position.get(to.main) ?? 0) < i ? "back" : "ahead", mainId: to.main });
      } else if (to?.branch !== undefined && column.get(to.branch) !== id) elsewhere.push(edge(e));
    }
    const subs = makeSubs(id, (t) => owner.get(t)?.main === id);
    return {
      id,
      key: node.key,
      kind: node.kind,
      subs,
      levels: levelsOf(subs),
      next,
      exits,
      elsewhere,
      actions: sendableRows(node),
      branches: branchTops.filter((b) => column.get(b) === id).sort(branchOrder(via, branchTops)).map(makeBranch),
    };
  });

  const columnOf: Record<string, string> = {};
  for (const [id, o] of owner) {
    const main = o.main ?? (o.branch !== undefined ? column.get(o.branch) : undefined);
    if (main !== undefined) columnOf[id] = main;
  }

  return {
    source,
    steps,
    depth: Math.max(0, ...steps.map((s) => s.levels.length)),
    unplaced: branchTops.filter((b) => !column.has(b)).map(makeBranch),
    global: chart.edges.filter((e) => containers.has(e.source)).map(edge),
    globalActions: [...containers].flatMap((id) => sendableRows(index.byId.get(id)!)),
    column: columnOf,
  };
}

/** Within a column: the branches a step reaches directly first, then each reached from them, in document order. */
const branchOrder = (via: Map<string, string | null>, tops: readonly string[]) => (a: string, b: string) => {
  const depth = (id: string): number => {
    const from = via.get(id);
    return from === null || from === undefined ? 0 : 1 + depth(from);
  };
  return depth(a) - depth(b) || tops.indexOf(a) - tops.indexOf(b);
};

/** A main step's state: passed (in the log), where the machine is, or still to come. */
export type LinearStatus = "done" | "current" | "pending";

/** A step's status: current while it (or a state in its column) is active, done once seen in the log. */
export function stepStatus(model: LinearModel, step: LinearStep, active: ReadonlySet<string>, visited: ReadonlySet<string>): LinearStatus {
  for (const id of active) if (model.column[id] === step.id) return "current";
  return visited.has(step.id) ? "done" : "pending";
}
