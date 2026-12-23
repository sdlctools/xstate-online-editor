/**
 * **The Flow view's model**: what the view shows of a machine, as plain data — no layout (`flowLayout.ts`), no React
 * (`FlowDiagram.tsx`), no word of the app's own (`flowWords.ts`).
 *
 * The main path and the states off it are the Linear view's (`../linear/linearModel.ts`). Every transition of the
 * chart is then put in one of these, so none is dropped:
 * - **next**: from a step to the one after it, on the arrow between their cards;
 * - **arcs**: from a step to another one, back (drawn below the line) or ahead past the next (above it). Several steps
 *   going to the same one in the same words share an arc;
 * - **sides**: into and out of a state off the path, said in words beside its card (`entries`, `exits`), the cards it
 *   is reached from carrying its **mark**;
 * - **anywhere**: from the root (or a state around the main path) to a step, said once; to a state off the path it is
 *   one of that state's entries (`from` `null`);
 * - **others**: what has no good place in the drawing — moves inside a card, transitions that stay where they are —
 *   listed by state.
 */
import type { AnyStateMachine } from "xstate";

import type { LinearModel } from "../linear/linearModel";
import type { Chart, ChartEdge, ChartNode, ChartNodeKind, ChartTransition } from "../playground/chartModel";
import { flowMetaOf, type FlowMeta, type FlowWho } from "./flowMeta";
import { wordsKey, wordsOf, type Words } from "./flowWords";

/**
 * Who works in a state: as it says (`meta.flow.who`), else what its transitions and actors show — it `runs` an actor,
 * `waits` for an event from outside, waits for a `timer`, `passes` on by itself, has states `inside` or in
 * `parallel`, is an `end`, a `history`, or none of these: it `stays`.
 */
export type FlowSort = FlowWho | "runs" | "waits" | "passes" | "inside" | "parallel" | "history" | "end" | "stays";

/** A state in a card: the card's own, and each state inside it. */
export type FlowState = {
  id: string;
  key: string;
  kind: ChartNodeKind;
  sort: FlowSort;
  flow: FlowMeta | null;
  /** The actors it invokes, by their sources' names (`null` an inline one). */
  runs: (string | null)[];
  /** XState's own `description`. */
  description: string | null;
  inside: FlowState[];
};

/** One or more transitions between the same two places in the same words. */
export type FlowWay = {
  /** The chart's ids (an edge's, or an actions-only row's transition). */
  ids: string[];
  words: Words;
  /** The transitions as the statechart writes them. */
  written: string[];
  /** The states inside the card it leaves from, and arrives at, when not the card's own (`run › retrying`). */
  from: string[];
  into: string[];
  /** The events a reader can send for it, each with the state that takes it. */
  sends: { event: string; source: string }[];
};

/** An arrow past other cards: from each of its legs' steps to `target` (indexes on the path). */
export type FlowArc = { direction: "back" | "ahead"; target: number; legs: { step: number; ids: string[] }[]; ways: FlowWay[] };

/** What a step's card shows of a state off the path it leads to. */
export type FlowMark = { side: string; letter: string; failure: boolean; ways: FlowWay[] };

export type FlowSide = {
  state: FlowState;
  /** Its mark's letter, when a step's card carries it. */
  letter: string | null;
  /** An actor's failure leads here. */
  failure: boolean;
  /** What leads here, by words: from these states, or from any (`null`). */
  entries: { way: FlowWay; from: string[] | null }[];
  /** Where it goes, by words; `back` when that is to steps no further than those that lead here. */
  exits: { way: FlowWay; to: string[]; back: boolean }[];
};

export type FlowStep = { state: FlowState; marks: FlowMark[] };

/** The listed transitions of one state (`null`: any state, the root's own); `to` `null` when it stays where it is. */
export type FlowOther = { state: string | null; ways: { way: FlowWay; to: string | null }[] };

export type FlowModel = {
  source: LinearModel["source"];
  steps: FlowStep[];
  /** From each step to the one after it (one fewer than the steps): empty when nothing leads there directly. */
  next: FlowWay[][];
  arcs: FlowArc[];
  sides: FlowSide[];
  anywhere: { way: FlowWay; to: string; in: string | null }[];
  others: FlowOther[];
  /** How many transitions `others` lists. */
  otherCount: number;
};

/** 0 → `A`, 25 → `Z`, 26 → `AA`. */
export const letterOf = (i: number): string => (i < 26 ? "" : letterOf(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));

const addAll = <T>(list: T[], more: readonly T[], same: (a: T, b: T) => boolean = (a, b) => a === b) => {
  for (const x of more) if (!list.some((y) => same(x, y))) list.push(x);
};

/** `way` joined to one of the same key (its words, and `extra`), or added. */
function join<T extends { way: FlowWay }>(list: T[], next: T, same: (a: T) => boolean): T {
  const key = wordsKey(next.way.words);
  const found = list.find((x) => wordsKey(x.way.words) === key && same(x));
  if (found === undefined) {
    list.push(next);
    return next;
  }
  mergeInto(found.way, next.way);
  return found;
}

function mergeInto(way: FlowWay, more: FlowWay) {
  addAll(way.ids, more.ids);
  addAll(way.written, more.written);
  addAll(way.from, more.from);
  addAll(way.into, more.into);
  addAll(way.sends, more.sends, (a, b) => a.event === b.event && a.source === b.source);
}

const addWay = (ways: FlowWay[], way: FlowWay) => {
  const key = wordsKey(way.words);
  const found = ways.find((w) => wordsKey(w.words) === key && w.into.join() === way.into.join());
  if (found === undefined) ways.push(way);
  else mergeInto(found, way);
};

export function flowModel(machine: AnyStateMachine, chart: Chart, linear: LinearModel): FlowModel {
  const byId = new Map(chart.nodes.map((n) => [n.id, n]));
  const stateNode = (id: string) => machine.getStateNodeById(id);
  const invokesOf = (id: string) =>
    stateNode(id).invoke.map((inv) => {
      const src = typeof inv.src === "string" && !inv.src.startsWith("xstate.invoke.") ? inv.src : null;
      return { id: inv.id, src, name: /^\d+\./.test(inv.id) ? src : inv.id };
    });

  const sortOf = (node: ChartNode, flow: FlowMeta | null): FlowSort => {
    if (flow?.who !== undefined) return flow.who;
    if (node.kind === "final") return "end";
    if (node.kind === "history") return "history";
    if (stateNode(node.id).invoke.length > 0) return "runs";
    if (node.kind === "parallel") return "parallel";
    if (node.kind === "compound") return "inside";
    const kinds = [
      ...chart.edges.filter((e) => e.source === node.id).map((e) => e.kind),
      ...node.rows.flatMap((r) => (r.transition === undefined ? [] : [r.transition.kind])),
    ];
    if (kinds.includes("event")) return "waits";
    if (kinds.includes("after")) return "timer";
    return kinds.includes("always") ? "passes" : "stays";
  };

  const stateOf = (id: string): FlowState => {
    const node = byId.get(id)!;
    const { meta, description } = stateNode(id);
    const flow = flowMetaOf(meta);
    return {
      id,
      key: node.key,
      kind: node.kind,
      sort: sortOf(node, flow),
      flow,
      runs: invokesOf(id).map((inv) => inv.src),
      description: typeof description === "string" && description.trim() !== "" ? description.trim() : null,
      inside: node.children.map(stateOf),
    };
  };

  // Whose card each state is in: a step's, a side state's, or none (the root, and any state around the main path).
  const card = new Map<string, { step: number } | { side: string }>();
  linear.steps.forEach((step, i) => {
    for (const s of [step, ...step.subs]) card.set(s.id, { step: i });
  });
  // The states off the path, in document order (the order Linear finds them in is its columns').
  const order = new Map(chart.nodes.map((n, i) => [n.id, i]));
  const branches = [...linear.steps.flatMap((s) => s.branches), ...linear.unplaced].sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  for (const branch of branches) for (const s of [branch, ...branch.subs]) card.set(s.id, { side: branch.id });
  const cardId = (id: string): string | null => {
    const at = card.get(id);
    return at === undefined ? null : "step" in at ? linear.steps[at.step].id : at.side;
  };

  /** A state inside a card, from the card down (`run › retrying`); the card's own, nothing. */
  const insideCard = (id: string): string[] => {
    const top = cardId(id);
    const names: string[] = [];
    for (let at: string | null = id; at !== null && at !== top; at = byId.get(at)!.parent) names.unshift(byId.get(at)!.key);
    return names.length === 0 ? [] : [names.join(" › ")];
  };
  /** A state by the names from its card down (`working › retrying`); outside every card, its own. */
  const nameOf = (id: string): string => {
    const top = cardId(id);
    return top === null ? byId.get(id)!.key : [byId.get(top)!.key, ...insideCard(id)].join(" › ");
  };

  /** The actor a result is of, worth naming only where its state starts several. */
  const whoOf = (source: string, { eventType }: ChartTransition): string | undefined => {
    const result = /^xstate\.(?:done\.actor|error\.actor|snapshot)\.(.+)$/.exec(eventType)?.[1];
    if (result === undefined) return undefined;
    const invokes = invokesOf(source);
    return invokes.length > 1 ? (invokes.find((inv) => inv.id === result)?.name ?? undefined) : undefined;
  };

  const wayOf = (e: ChartEdge): FlowWay => ({
    ids: [e.id],
    words: wordsOf(e.transition, whoOf(e.source, e.transition)),
    written: [e.label.join(" ")],
    from: cardId(e.source) === null ? [] : insideCard(e.source),
    into: cardId(e.target) === null ? [] : insideCard(e.target),
    sends: e.sendable === undefined ? [] : [{ event: e.sendable, source: e.source }],
  });

  const next: FlowWay[][] = linear.steps.slice(1).map(() => []);
  const pairs = new Map<string, { step: number; target: number; ways: FlowWay[] }>();
  const marks = linear.steps.map(() => new Map<string, { failure: boolean; ways: FlowWay[] }>());
  const sides = new Map<string, FlowSide>(
    branches.map((b) => [b.id, { state: stateOf(b.id), letter: null, failure: false, entries: [], exits: [] }]),
  );
  const anywhere: FlowModel["anywhere"] = [];
  const listed = new Map<string, FlowOther["ways"]>();
  const list = (source: string, way: FlowWay, to: string | null) => {
    if (!listed.has(source)) listed.set(source, []);
    // Its places are the list's own heading and target.
    join(listed.get(source)!, { way: { ...way, from: [], into: [] }, to }, (x) => x.to === to);
  };

  for (const e of chart.edges) {
    const from = card.get(e.source);
    const to = card.get(e.target);
    const way = wayOf(e);
    if (to === undefined || (from !== undefined && cardId(e.source) === cardId(e.target))) {
      // Inside one card, or to a state around the path itself (the root starting again).
      list(e.source, way, nameOf(e.target));
    } else if (from === undefined) {
      const around = e.source === chart.rootId ? null : byId.get(e.source)!.key;
      if ("side" in to && around === null) join(sides.get(to.side)!.entries, { way, from: null }, (x) => x.from === null);
      else join(anywhere, { way, to: nameOf(e.target), in: around }, (x) => x.to === nameOf(e.target) && x.in === around);
    } else if ("step" in from && "step" in to) {
      if (to.step === from.step + 1) addWay(next[from.step], way);
      else {
        const key = `${from.step}-${to.step}`;
        if (!pairs.has(key)) pairs.set(key, { step: from.step, target: to.step, ways: [] });
        addWay(pairs.get(key)!.ways, way);
      }
    } else {
      if ("side" in to) {
        const side = sides.get(to.side)!;
        // Its places are said in the line, from the card down.
        const entry = join(side.entries, { way: { ...way, from: [] }, from: [] as string[] }, (x) => x.from !== null);
        addAll(entry.from!, [nameOf(e.source)]);
        if (e.kind === "error") side.failure = true;
        if ("step" in from) {
          const at = marks[from.step];
          if (!at.has(to.side)) at.set(to.side, { failure: false, ways: [] });
          const mark = at.get(to.side)!;
          addWay(mark.ways, wayOf(e));
          if (e.kind === "error") mark.failure = true;
        }
      }
      if ("side" in from) {
        const exit = join(sides.get(from.side)!.exits, { way: { ...wayOf(e), into: [] }, to: [] as string[], back: false }, () => true);
        addAll(exit.to, [nameOf(e.target)]);
      }
    }
  }
  for (const node of chart.nodes) {
    for (const row of node.rows) {
      if (row.transition === undefined) continue;
      const way: FlowWay = {
        ids: [row.transition.id],
        words: wordsOf(row.transition, whoOf(node.id, row.transition)),
        written: [row.text],
        from: [],
        into: [],
        sends: row.event === undefined ? [] : [{ event: row.event, source: node.id }],
      };
      list(node.id, way, null);
    }
  }

  // The path's order, whatever order they were written in: "back to planning, searching, checking".
  const stepName = new Map(linear.steps.map((s, i) => [s.key, i]));
  const rank = (name: string) => stepName.get(name.split(" › ")[0]) ?? linear.steps.length;
  for (const [id, side] of sides) {
    for (const entry of side.entries) entry.from?.sort((a, b) => rank(a) - rank(b));
    // The furthest step that leads here; reached only from another state off the path, the step that one hangs from.
    const from = marks.reduce((last, m, i) => (m.has(id) ? i : last), linear.steps.findIndex((s) => s.id === linear.column[id]));
    for (const exit of side.exits) {
      exit.to.sort((a, b) => rank(a) - rank(b));
      exit.back = exit.to.every((name) => rank(name) <= from);
    }
  }

  // The letters, in the order the side states are shown: only those a step's card marks.
  let letters = 0;
  for (const [id, side] of sides) if (marks.some((m) => m.has(id))) side.letter = letterOf(letters++);

  // The arcs: a pair of steps each, those to the same step in the same words one.
  const arcs: FlowArc[] = [];
  const wordsOfWays = (ways: readonly FlowWay[]) => ways.map((w) => `${wordsKey(w.words)}>${w.into.join()}`).sort().join("|");
  for (const { step, target, ways } of [...pairs.values()].sort((a, b) => a.step - b.step || a.target - b.target)) {
    const direction = target < step ? "back" : "ahead";
    const leg = { step, ids: ways.flatMap((w) => w.ids) };
    const same = arcs.find((a) => a.target === target && a.direction === direction && wordsOfWays(a.ways) === wordsOfWays(ways));
    if (same === undefined) arcs.push({ direction, target, legs: [leg], ways });
    else {
      same.legs.push(leg);
      for (const way of ways) addWay(same.ways, way);
    }
  }

  const others: FlowOther[] = [...chart.nodes]
    .filter((n) => listed.has(n.id))
    .map((n) => ({ state: n.id === chart.rootId ? null : nameOf(n.id), ways: listed.get(n.id)! }));

  return {
    source: linear.source,
    steps: linear.steps.map((step, i) => ({
      state: stateOf(step.id),
      marks: [...marks[i]].map(([side, mark]) => ({ side, letter: sides.get(side)!.letter!, ...mark })).sort((a, b) => a.letter.length - b.letter.length || a.letter.localeCompare(b.letter)),
    })),
    next,
    arcs,
    sides: [...sides.values()],
    anywhere,
    others,
    otherCount: others.reduce((n, o) => n + o.ways.reduce((m, w) => m + w.way.ids.length, 0), 0),
  };
}

/** Where a card's state stands: the machine is in it, was in it, or hasn't been. */
export type FlowStatus = "current" | "visited" | "coming";

/**
 * The states the machine has been in: those its log shows (`visited`), and those it only passed through on the way (an
 * `always` moves on before any snapshot is logged), known by the transitions it took (`taken`, the chart's ids).
 */
export function visitedStates(chart: Chart, visited: ReadonlySet<string>, taken: ReadonlySet<string>): ReadonlySet<string> {
  const out = new Set(visited);
  const parents = new Map(chart.nodes.map((n) => [n.id, n.parent]));
  for (const e of chart.edges) {
    if (!taken.has(e.id)) continue;
    for (let at: string | null = e.target; at !== null; at = parents.get(at) ?? null) out.add(at);
  }
  return out;
}

export const flowStatus = (id: string, active: ReadonlySet<string>, visited: ReadonlySet<string>): FlowStatus =>
  active.has(id) ? "current" : visited.has(id) ? "visited" : "coming";
