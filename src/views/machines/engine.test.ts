import { beforeAll, describe, expect, it } from "vitest";
import { createActor } from "xstate";

import {
  AGREEMENT_FIELDS,
  agrees,
  configEdges,
  decide,
  diffFacts,
  firedRecorder,
  makeMachine,
  oneFactEdges,
  replay,
  sendFacts,
  stateOf,
  type MachineDef,
} from "./engine";
import { loadMachine, machineSummaryById, MACHINES } from "./machineData";

/*
  Over the repository's own machine, as `yarn machines` generated it (`scripts/build-machines.mjs`): the browser's
  side of Settle must decide every supported case as jq recorded it, and the XState machine must settle there.
*/
let def: MachineDef;
beforeAll(async () => {
  const loaded = await loadMachine("issue-layer1");
  if (loaded === null) throw new Error("no generated issue-layer1: run `yarn machines`");
  def = loaded;
});

describe("the generated data", () => {
  it("lists every machine with its counts, and loads each one's file; an unknown id is null", async () => {
    expect(MACHINES.map((m) => m.id)).toContain("issue-layer1");
    const summary = machineSummaryById("issue-layer1")!;
    expect(summary).toMatchObject({ states: def.rules.states.length, cases: def.cases.length, traces: def.traces.length });
    expect(summary.rules).toBe(def.rules.layers.reduce((n, l) => n + l.rules.length, 0));
    expect(await loadMachine("nope")).toBeNull();
    expect(await loadMachine(undefined)).toBeNull();
  });

  it("carries the fact names the rules read, the generated config and the traces in order", () => {
    expect(def.facts).toContain("read.complete");
    expect(new Set(def.facts).size).toBe(def.facts.length);
    expect(def.config).toMatchObject({ initial: "unknown" });
    // The C pattern: every state has an eventless transition to each other state.
    const n = def.rules.states.length;
    expect(configEdges(def)).toHaveLength(n * (n - 1));
    expect(def.traces.map((t) => t.id)).toEqual([...def.traces.map((t) => t.id)].sort());
    expect(def.traces.every((t) => t.snapshots.length > 0)).toBe(true);
  });
});

describe("the evaluator agrees with jq", () => {
  it("on every supported case, field by field", () => {
    const supported = def.cases.filter((c) => c.supported);
    expect(supported.length).toBeGreaterThan(0);
    for (const c of supported) {
      const js = decide(def.rules, c.named);
      for (const field of AGREEMENT_FIELDS) expect(js[field], `case ${c.n} ${field}`).toEqual(c.jq[field]);
      expect(agrees(def, c), `case ${c.n}`).toEqual({ ok: true, bad: [], refOk: true });
    }
  });

  it("has nothing to say on a case that isn't this machine's", () => {
    const unsupported = def.cases.find((c) => !c.supported);
    expect(unsupported).toBeDefined();
    expect(agrees(def, unsupported!)).toBeNull();
  });

  it("names the fields a wrong answer differs on", () => {
    const c = def.cases.find((x) => x.supported)!;
    expect(agrees(def, { ...c, jq: { ...c.jq, action: "something-else" } })).toMatchObject({ ok: false, bad: ["action"] });
  });
});

describe("makeMachine", () => {
  it("starts in unknown and settles on a FACTS event in jq's state, in one step, for every supported case", () => {
    for (const c of def.cases.filter((x) => x.supported)) {
      const actor = createActor(makeMachine(def)).start();
      expect(stateOf(actor)).toBe("unknown");
      actor.send({ type: "FACTS", named: c.named });
      expect(stateOf(actor), `case ${c.n}`).toBe(c.jq.state);
      expect(actor.getSnapshot().context.decision?.rule).toBe(decide(def.rules, c.named).rule);
      actor.stop();
    }
  });

  it("fires the exit and entry actions of a move, and records it with the facts that changed", () => {
    const fired: string[] = [];
    const actor = createActor(makeMachine(def, firedRecorder(fired))).start();
    const c = def.cases.find((x) => x.supported && x.jq.state === "ready")!;
    const first = sendFacts(actor, fired, c.named, { kind: "case", n: c.n }, null);
    expect(first).toMatchObject({ from: "unknown", to: "ready", moved: true, action: c.jq.action });
    expect(first.actions).toEqual(["exit left(unknown)", "entry announce(ready)"]);
    expect(first.changed).toHaveLength(Object.keys(c.named.facts).length);

    // The same facts again: a stay, nothing fired, nothing changed.
    const again = sendFacts(actor, fired, c.named, { kind: "case", n: c.n }, c.named);
    expect(again).toMatchObject({ from: "ready", to: "ready", moved: false, actions: [], changed: [] });

    // One fact switched to unknown: the machine can no longer tell, and moves to unknown.
    const next = { ...c.named, facts: { ...c.named.facts, "read.complete": null } };
    const move = sendFacts(actor, fired, next, { kind: "fact", fact: "read.complete", value: null }, c.named);
    expect(move.to).toBe(decide(def.rules, next).state);
    expect(move.changed).toEqual([{ fact: "read.complete", from: true, to: null }]);
    actor.stop();
  });
});

describe("diffFacts", () => {
  it("lists every fact of a first snapshot, then only what changed", () => {
    expect(diffFacts(undefined, { a: true, b: null })).toEqual([
      { fact: "a", from: undefined, to: true },
      { fact: "b", from: undefined, to: null },
    ]);
    expect(diffFacts({ a: true, b: null }, { a: true, b: false })).toEqual([{ fact: "b", from: null, to: false }]);
  });
});

describe("oneFactEdges", () => {
  it("is S → T only where one fact of a case in S changed settles in T, labelled by that fact's change", () => {
    const edges = oneFactEdges(def);
    expect(edges.length).toBeGreaterThan(0);
    const states = new Set(def.rules.states.map((s) => s.id));
    for (const e of edges) {
      expect(e.from).not.toBe(e.to);
      expect(states.has(e.from) && states.has(e.to)).toBe(true);
      for (const label of e.labels) {
        const [fact, value] = label.split("=");
        expect(def.facts).toContain(fact);
        expect(["true", "false", "unknown"]).toContain(value);
      }
    }
    // Each label is witnessed by a case: switching that one fact moves it from S to T.
    const [edge] = edges;
    const [fact, text] = edge.labels[0].split("=");
    const value = text === "true" ? true : text === "false" ? false : null;
    const witness = def.cases.some(
      (c) =>
        c.supported &&
        decide(def.rules, c.named).state === edge.from &&
        c.named.facts[fact] !== value &&
        decide(def.rules, { ...c.named, facts: { ...c.named.facts, [fact]: value } }).state === edge.to,
    );
    expect(witness).toBe(true);
  });
});

describe("replay", () => {
  it("feeds a trace's snapshots to a fresh machine, ending where the evaluator says", () => {
    const trace = def.traces.reduce((a, b) => (b.snapshots.length > a.snapshots.length ? b : a));
    const moves = replay(def, trace.snapshots, trace.id);
    expect(moves).toHaveLength(trace.snapshots.length);
    expect(moves[0].from).toBe("unknown");
    for (let i = 1; i < moves.length; i++) expect(moves[i].from).toBe(moves[i - 1].to);
    expect(moves[moves.length - 1].to).toBe(decide(def.rules, trace.snapshots[trace.snapshots.length - 1]).state);
  });
});
