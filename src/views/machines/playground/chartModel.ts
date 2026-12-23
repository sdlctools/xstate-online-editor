/**
 * **The statechart's model**, read off a compiled machine's `StateNode` tree (`machine.root`): a node per state
 * (its kind, its parent, whether it is its parent's initial state, the rows its box lists) and an edge per
 * transition with a target (its event, its label lines: `next` / `IF guard` / `ELSE`, `after 2s`, `always`,
 * `done.actor.run`). A transition with no target (actions only) is a row of its state's box instead.
 *
 * Plain data, no layout: `StatechartDiagram` lays it out with ELK. Also here, what the simulation needs from the
 * tree: the states a snapshot's value makes active, and the events those states take.
 */
import type { AnyStateMachine, StateValue } from "xstate";

/** The `StateNode` of the machine — what `machine.root` and its `states` are. */
type AnyNode = AnyStateMachine["root"];
type AnyTransition = { target?: readonly AnyNode[]; guard?: unknown; actions?: readonly unknown[]; eventType: string; delay?: string | number; description?: string };

export type ChartNodeKind = "atomic" | "compound" | "parallel" | "final" | "history";

/**
 * A transition as it was written, for a view that words it itself (the Flow view): `label` and `text` are the
 * statechart's own words for it.
 */
export type ChartTransition = {
  /** `<state>::<event>::<its place among that event's>` (`transitionIdOf`): a row's id; an edge's adds its target's place. */
  id: string;
  eventType: string;
  kind: ChartEdgeKind;
  /** An `after`'s delay: a number, a named delay, `"inline"` for an expression. */
  delay?: string | number;
  /** XState's own `description`. */
  description?: string;
  /** Its guard, as written (a name, `{ type, params }`, a function). */
  guard?: unknown;
  /** It has no guard and one before it does: taken when none of theirs held. */
  otherwise?: boolean;
};

/** A line in a state's box: an entry or exit action, an invoked actor, a transition with no target (`event`). */
export type ChartRow = { text: string; event?: string; transition?: ChartTransition };

export type ChartNode = {
  /** The state node's id (`machine.state.child`). */
  id: string;
  /** Its name. */
  key: string;
  kind: ChartNodeKind;
  parent: string | null;
  /** A region of a parallel state. */
  region: boolean;
  /** Its compound parent's initial state. */
  initial: boolean;
  rows: ChartRow[];
  children: string[];
  /** Its tags (`tags: ["main"]`), as written. */
  tags?: string[];
};

export type ChartEdgeKind = "event" | "always" | "after" | "done" | "error";

export type ChartEdge = {
  id: string;
  source: string;
  target: string;
  /** The raw event type (`""` for `always`). */
  eventType: string;
  kind: ChartEdgeKind;
  /** The label's lines: the event, then `IF guard` / `ELSE` when it has one. */
  label: string[];
  /** The event a reader can send for it (an `event` edge's type). */
  sendable?: string;
  transition: ChartTransition;
};

export type Chart = { rootId: string; nodes: ChartNode[]; edges: ChartEdge[]; userEvents: string[] };

/** A user event: not XState's own (`xstate.*`), not `always` (`""`), not the wildcard. */
export const isUserEvent = (type: string): boolean => type !== "" && type !== "*" && !type.startsWith("xstate.");

/** `2000` → `2s`, `500` → `500ms`, a named delay as named. */
export const delayText = (delay: string | number): string => {
  const n = typeof delay === "number" ? delay : /^\d+$/.test(delay) ? Number(delay) : null;
  if (n === null) return String(delay);
  return n >= 1000 && n % 100 === 0 ? `${n / 1000}s` : `${n}ms`;
};

/** An event type as the chart and the log write it: `init`, `always`, `after 2s`, `done.actor.run`, `next`. */
export function eventText(type: string, delay?: string | number): string {
  if (type === "xstate.init") return "init";
  if (type === "") return "always";
  const after = /^xstate\.after\.([^.]+)\./.exec(type);
  if (after) return `after ${delayText(delay ?? after[1])}`;
  if (type.startsWith("xstate.done.") || type.startsWith("xstate.error.")) return type.slice("xstate.".length);
  return type;
}

const paramsText = (params: unknown): string =>
  typeof params === "object" && params !== null ? `(${Object.values(params).map((v) => (typeof v === "string" ? v : JSON.stringify(v))).join(", ")})` : "";

/** A guard's name: `"ok"`, `{ type: "ok", params }` → `ok(…)`, a built-in (`and`) by its name, an inline one "inline". */
export function guardText(guard: unknown): string {
  if (typeof guard === "string") return guard;
  if (typeof guard === "function") return guard.name && guard.name !== "guard" ? guard.name : "inline";
  if (typeof guard === "object" && guard !== null && "type" in guard) {
    const g = guard as { type: unknown; params?: unknown };
    return typeof g.type === "string" ? `${g.type}${paramsText(g.params)}` : "inline";
  }
  return "inline";
}

/** An action's name: `"reset"`, `{ type, params }`, a built-in (`assign`), an inline one "inline". */
export function actionText(action: unknown): string {
  if (typeof action === "string") return action;
  if (typeof action === "object" && action !== null && "type" in action) {
    const a = action as { type: unknown; params?: unknown };
    return typeof a.type === "string" ? `${a.type}${paramsText(a.params)}` : "inline";
  }
  if (typeof action === "function") {
    const type = (action as { type?: unknown }).type;
    if (typeof type === "string") return type.replace(/^xstate\./, "");
    return action.name || "inline";
  }
  return "inline";
}

/** The actions XState adds for `after` (the delayed raise on entry, its cancel on exit): not the writer's. */
const isDelayAction = (action: unknown) => {
  if (typeof action !== "function") return false;
  const { type, id, sendId } = action as { type?: unknown; id?: unknown; sendId?: unknown };
  return (type === "xstate.raise" || type === "xstate.cancel") && /^xstate\.after\./.test(String(id ?? sendId ?? ""));
};

const kindOfEvent = (type: string): ChartEdgeKind =>
  type === "" ? "always" : type.startsWith("xstate.after.") ? "after" : type.startsWith("xstate.done.") ? "done" : type.startsWith("xstate.error.") ? "error" : "event";

/** An invoked actor's line: its source's name (an inline one "inline"), and its id when the writer gave one. */
function invokeText(inv: { id: string; src: unknown }): string {
  const src = typeof inv.src === "string" && !inv.src.startsWith("xstate.invoke.") ? inv.src : "inline";
  const ownId = !/^\d+\./.test(inv.id);
  return `invoke / ${src}${ownId && inv.id !== src ? ` #${inv.id}` : ""}`;
}

/** The ids of a transition the machine took, as the chart has them: an edge's for each of its targets, else its row's. */
export function transitionIdsOf(t: AnyTransition & { source: AnyNode }): string[] {
  const list = (t.eventType === "" ? t.source.always : t.source.transitions.get(t.eventType)) as readonly unknown[] | undefined;
  const i = list?.indexOf(t) ?? -1;
  if (i < 0) return [];
  const id = `${t.source.id}::${t.eventType}::${i}`;
  const targets = t.target ?? [];
  return targets.length === 0 ? [id] : targets.map((_, j) => `${id}::${j}`);
}

/** The chart of a machine. Reading every transition resolves its targets, so a bad target throws here. */
export function chartOf(machine: AnyStateMachine): Chart {
  const nodes: ChartNode[] = [];
  const edges: ChartEdge[] = [];
  const userEvents = new Set<string>();

  const visit = (node: AnyNode, parent: AnyNode | null) => {
    const rows: ChartRow[] = [];
    for (const a of node.entry.filter((x: unknown) => !isDelayAction(x))) rows.push({ text: `entry / ${actionText(a)}` });
    for (const a of node.exit.filter((x: unknown) => !isDelayAction(x))) rows.push({ text: `exit / ${actionText(a)}` });
    for (const inv of node.invoke) rows.push({ text: invokeText(inv) });
    if (node.type === "history") rows.push({ text: `history: ${node.history === "deep" ? "deep" : "shallow"}` });

    // A delay is a number, a named delay, or an expression (drawn "inline").
    const delays = new Map<string, string | number>(
      node.after.map((t): [string, string | number] => [t.eventType, typeof t.delay === "function" ? "inline" : t.delay]),
    );
    const groups: [string, readonly AnyTransition[]][] = [...(node.transitions as Map<string, AnyTransition[]>).entries()];
    if (node.always) groups.push(["", node.always as AnyTransition[]]);

    for (const [eventType, transitions] of groups) {
      const event = eventText(eventType, delays.get(eventType));
      if (isUserEvent(eventType)) userEvents.add(eventType);
      transitions.forEach((t, i) => {
        const guarded = t.guard !== undefined;
        const condition = guarded ? `IF ${guardText(t.guard)}` : transitions.slice(0, i).some((x) => x.guard !== undefined) ? "ELSE" : null;
        const targets = t.target ?? [];
        const transition: ChartTransition = {
          id: `${node.id}::${eventType}::${i}`,
          eventType,
          kind: kindOfEvent(eventType),
          ...(delays.has(eventType) ? { delay: delays.get(eventType) } : {}),
          ...(typeof t.description === "string" && t.description.trim() !== "" ? { description: t.description.trim() } : {}),
          ...(guarded ? { guard: t.guard } : {}),
          ...(condition === "ELSE" ? { otherwise: true } : {}),
        };
        if (targets.length === 0) {
          const actions = (t.actions ?? []).map(actionText).join(", ");
          rows.push({
            text: `${event}${condition ? ` ${condition}` : ""}${actions ? ` / ${actions}` : ""}`,
            ...(isUserEvent(eventType) ? { event: eventType } : {}),
            transition,
          });
          return;
        }
        targets.forEach((target, j) => {
          edges.push({
            id: `${transition.id}::${j}`,
            source: node.id,
            target: target.id,
            eventType,
            kind: transition.kind,
            label: condition ? [event, condition] : [event],
            ...(isUserEvent(eventType) ? { sendable: eventType } : {}),
            transition,
          });
        });
      });
    }

    const children = Object.values(node.states) as AnyNode[];
    nodes.push({
      id: node.id,
      key: node.key,
      kind: node.type,
      parent: parent?.id ?? null,
      region: parent?.type === "parallel",
      initial: parent !== null && parent.type === "compound" && (parent.initial?.target ?? []).some((s: AnyNode) => s.id === node.id),
      rows,
      children: children.map((c) => c.id),
      ...(node.tags.length > 0 ? { tags: [...node.tags] } : {}),
    });
    for (const child of children) visit(child, node);
  };

  visit(machine.root, null);
  return { rootId: machine.root.id, nodes, edges, userEvents: [...userEvents] };
}

/** The ids of the states a snapshot's value makes active, the root first, each parent before its children. */
export function activeIds(machine: AnyStateMachine, value: StateValue): string[] {
  const out = [machine.root.id];
  const walk = (node: AnyNode, v: StateValue) => {
    if (typeof v === "string") {
      const child = node.states[v] as AnyNode | undefined;
      if (child) out.push(child.id);
      return;
    }
    for (const [key, sub] of Object.entries(v)) {
      const child = node.states[key] as AnyNode | undefined;
      if (!child) continue;
      out.push(child.id);
      if (sub !== undefined) walk(child, sub as StateValue);
    }
  };
  walk(machine.root, value);
  return out;
}

/** The user events the active states take (deepest state first, as XState picks), each once. */
export function eventsOf(machine: AnyStateMachine, active: readonly string[]): string[] {
  const out = new Set<string>();
  for (const id of [...active].reverse()) {
    const node = machine.getStateNodeById(id) as AnyNode;
    for (const type of (node.transitions as Map<string, unknown>).keys()) if (isUserEvent(type)) out.add(type);
  }
  return [...out];
}

/** A state value as the panel shows it: a name, or JSON for a nested or parallel state. */
export const valueText = (value: StateValue): string => (typeof value === "string" ? value : JSON.stringify(value));
