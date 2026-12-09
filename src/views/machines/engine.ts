/**
 * **The simulator's engine** — a machine's generated XState config with its implementations, generic over any
 * rules.json in Settle's format. Ported from `sim/src/engine.js` (and the one-fact graph from
 * `sim/src/LayeredDiagram.jsx`, the agreement check from `sim/src/App.jsx`).
 *
 * The evaluator is **not copied**: `decide` is the repo's own `engine/evaluator.mjs`, the code `engine/agree.mjs`
 * checks against jq — so the browser and the agreement test run the same thing (`vite.config.ts` lets the dev server
 * read the folder above the app; `engine/evaluator.d.mts` gives it types).
 */
import { assign, createActor, setup, type Actor } from "xstate";

import { decide } from "../../../../engine/evaluator.mjs";
import type { Decision, FactValue, NamedFacts, Rules, StateDef } from "../../../../engine/evaluator.mjs";

export { decide };
export type { Decision, FactValue, NamedFacts, Rules, StateDef };

/** A recorded case (`cases.json`, `engine/cases.mjs`): its named facts and jq's answer, or why it isn't this machine's. */
export type MachineCase = {
  n: number;
  name: string;
  base?: string;
  kind?: string;
  supported: boolean;
  why?: string;
  named: NamedFacts;
  /** eval.jq's decision for `named`. */
  jq: Decision;
  /** The plugin's reference decide.jq's answer, where one was recorded. */
  reference?: Partial<Decision> | null;
};

/** A trace: the shadow driver's snapshots of one issue's named facts, in order. */
export type MachineTrace = { id: string; snapshots: NamedFacts[] };

/** `generated/<id>.json` (`scripts/build-machines.mjs`). */
export type MachineDef = {
  id: string;
  title: string;
  rules: Rules;
  /** Every fact name the rules read, in the order they first appear. */
  facts: string[];
  /** The XState config `engine/gen-xstate.mjs` generates (plain JSON: guards and actions named). */
  config: Record<string, unknown>;
  cases: MachineCase[];
  traces: MachineTrace[];
};

/** `generated/index.json`'s entries: what the sidebar and the Machines page show. */
export type MachineSummary = { id: string; title: string; states: number; rules: number; cases: number; traces: number };

/** Every entry and exit action, as it fires: `hooks.onEntry(state, decision, action)`. */
export type MachineHooks = {
  onEntry?: (state: string, decision: Decision | null, action: string) => void;
  onExit?: (state: string, decision: Decision | null, action: string) => void;
};

type SimContext = { facts: NamedFacts | null; decision: Decision | null };
type FactsEvent = { type: "FACTS"; named: NamedFacts };

/** The machine for `def`: the generated config, its guard (`isTarget`) and its actions given here. */
export function makeMachine(def: MachineDef, hooks: MachineHooks = {}) {
  return setup({
    types: {} as { context: SimContext; events: FactsEvent },
    guards: {
      isTarget: ({ context }, params: { target: string }) => context.decision != null && context.decision.state === params.target,
    },
    actions: {
      assignFacts: assign(({ event }) => ({ facts: event.named, decision: decide(def.rules, event.named) })),
      announce: ({ context }, params: { state: string }) => hooks.onEntry?.(params.state, context.decision, "announce"),
      left: ({ context }, params: { state: string }) => hooks.onExit?.(params.state, context.decision, "left"),
    },
    // The config is data (generated, JSON): its guards' and actions' names are the ones above.
  }).createMachine(def.config as never);
}

export type SimMachine = ReturnType<typeof makeMachine>;
export type SimActor = Actor<SimMachine>;

/** A fact that changed between two snapshots (`from` undefined: the first snapshot). */
export type FactChange = { fact: string; from: FactValue | undefined; to: FactValue };

export function diffFacts(a: Record<string, FactValue> | undefined, b: Record<string, FactValue>): FactChange[] {
  if (!a) return Object.entries(b).map(([fact, to]) => ({ fact, from: undefined, to }));
  return Object.keys(b)
    .filter((k) => a[k] !== b[k])
    .map((fact) => ({ fact, from: a[fact], to: b[fact] }));
}

/** What sent a snapshot: a case picked, a fact switched, a trace's step. */
export type MoveSource =
  | { kind: "case"; n: number }
  | { kind: "fact"; fact: string; value: FactValue }
  | { kind: "trace"; trace: string; snapshot: number };

/** One FACTS event and what it did: the move (or the stay), the rule, the actions that fired, the facts that changed. */
export type Move = {
  id: number;
  source: MoveSource;
  from: string;
  to: string;
  moved: boolean;
  rule: string;
  action: string;
  actions: string[];
  changed: FactChange[];
};

let nextMoveId = 1;

/** The state an actor is in (the machines are flat: a state's id). */
export const stateOf = (actor: SimActor): string => String(actor.getSnapshot().value);

/**
 * Send one snapshot of named facts to `actor` and record the move. `fired` is the buffer the machine's hooks push
 * their actions into (`firedRecorder`); it is emptied first.
 */
export function sendFacts(actor: SimActor, fired: string[], named: NamedFacts, source: MoveSource, prev: NamedFacts | null): Move {
  fired.length = 0;
  const from = stateOf(actor);
  actor.send({ type: "FACTS", named });
  const snapshot = actor.getSnapshot();
  const decision = snapshot.context.decision;
  const to = String(snapshot.value);
  return {
    id: nextMoveId++,
    source,
    from,
    to,
    moved: from !== to,
    rule: decision?.rule ?? "-",
    action: decision?.action ?? "-",
    actions: [...fired],
    changed: diffFacts(prev?.facts, named.facts),
  };
}

/** Hooks that write each fired action into `fired` as `entry announce(ready)` / `exit left(in-review)`. */
export const firedRecorder = (fired: string[]): MachineHooks => ({
  onEntry: (state, _decision, action) => fired.push(`entry ${action}(${state})`),
  onExit: (state, _decision, action) => fired.push(`exit ${action}(${state})`),
});

/** Feed snapshots into a fresh machine; every move, oldest first (pure: a replay has no side effects). */
export function replay(def: MachineDef, snapshots: readonly NamedFacts[], label = "replay"): Move[] {
  const fired: string[] = [];
  const actor = createActor(makeMachine(def, firedRecorder(fired))).start();
  const moves: Move[] = [];
  let prev: NamedFacts | null = null;
  snapshots.forEach((named, i) => {
    moves.push(sendFacts(actor, fired, named, { kind: "trace", trace: label, snapshot: i + 1 }, prev));
    prev = named;
  });
  actor.stop();
  return moves;
}

/** The fields of a decision the browser's evaluator must give as jq did. */
export const AGREEMENT_FIELDS = ["state", "action", "who", "code", "reason", "notice"] as const;

/** Whether the browser's evaluator agrees with jq on a case (`null`: the case isn't this machine's). */
export type Agreement = { ok: boolean; bad: string[]; refOk: boolean } | null;

export function agrees(def: MachineDef, c: MachineCase): Agreement {
  if (!c.supported) return null;
  const js = decide(def.rules, c.named);
  const bad = AGREEMENT_FIELDS.filter((k) => JSON.stringify(js[k]) !== JSON.stringify(c.jq[k]));
  return { ok: bad.length === 0, bad: [...bad], refOk: !c.reference || c.reference.state === js.state };
}

/** A fact's value as code writes it (`k=true`, `null` → `unknown`). */
export const factText = (v: FactValue | undefined): string => (v === true ? "true" : v === false ? "false" : v === null ? "unknown" : "-");

/** An edge of the one-fact graph: S → T, with every `fact=value` change that takes a case in S there. */
export type FactEdge = { from: string; to: string; labels: string[] };

/**
 * **The one-fact graph**: S → T when changing one named fact of a supported case in S settles in T (the evaluator
 * over the machine's cases) — what can move the machine, one fact at a time. In the C pattern every state reaches
 * every other, which no layout makes readable; this is the graph the layered diagram draws.
 */
export function oneFactEdges(def: MachineDef): FactEdge[] {
  const edges = new Map<string, { from: string; to: string; labels: Set<string> }>();
  for (const c of def.cases.filter((x) => x.supported)) {
    const from = decide(def.rules, c.named).state;
    for (const k of def.facts) {
      for (const v of [true, false, null] as const) {
        if (c.named.facts[k] === v) continue;
        const to = decide(def.rules, { ...c.named, facts: { ...c.named.facts, [k]: v } }).state;
        if (to === from) continue;
        const key = `${from}→${to}`;
        if (!edges.has(key)) edges.set(key, { from, to, labels: new Set() });
        edges.get(key)!.labels.add(`${k}=${factText(v)}`);
      }
    }
  }
  return [...edges.values()].map((e) => ({ from: e.from, to: e.to, labels: [...e.labels].sort() }));
}

/** Every generated transition of the config (`always` from each state to each other): the ring diagram's edges. */
export function configEdges(def: MachineDef): { from: string; to: string }[] {
  const states = (def.config.states ?? {}) as Record<string, { always?: { target: string }[] }>;
  return Object.entries(states).flatMap(([from, s]) => (s.always ?? []).map((t) => ({ from, to: t.target })));
}
