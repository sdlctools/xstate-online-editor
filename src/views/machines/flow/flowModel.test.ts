import { and, createMachine, not, type AnyStateMachine } from "xstate";
import { describe, expect, it } from "vitest";

import i18n from "../../../i18n";
import { exampleFiles } from "../../../test/exampleFiles";
import { researchJob } from "../../../test/researchJob";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import { activeIds, chartOf, type Chart } from "../playground/chartModel";
import { compileProject } from "../playground/compile";
import { SHIPPED_PROJECTS } from "../projects/shipped";
import { RuntimeSession } from "../runtime-v1/session";
import { flowMetaOf, textOf } from "./flowMeta";
import { flowModel, flowStatus, letterOf, visitedStates, type FlowModel, type FlowWay } from "./flowModel";
import { plainName, say } from "./flowWords";

const modelOf = (machine: AnyStateMachine) => {
  const chart = chartOf(machine);
  return { chart, model: flowModel(machine, chart, linearModel(chart, { mainPath: mainPathMeta(machine) })) };
};
const of = (config: object) => modelOf(createMachine(config as never));
const text = (way: FlowWay) => say(way.words, i18n.t);

/** Every machine a shipped example defines: its entry's, and its files' (the station, the agent session, …). */
const EXAMPLE_MACHINES = SHIPPED_PROJECTS.flatMap(({ id }) => {
  const result = compileProject(exampleFiles(id));
  if (!result.ok) throw new Error(result.error.message);
  return [...result.value.sources].map(([machine, file]) => [`${id}/${file}`, machine] as const);
});

const waysOf = (m: FlowModel): FlowWay[] => [
  ...m.next.flat(),
  ...m.arcs.flatMap((a) => a.ways),
  ...m.sides.flatMap((s) => [...s.entries.map((e) => e.way), ...s.exits.map((e) => e.way)]),
  ...m.anywhere.map((a) => a.way),
  ...m.others.flatMap((o) => o.ways.map((w) => w.way)),
];
/** Every transition of the chart, as written: its edges, and its actions-only ones. */
const everyId = (chart: Chart) => [...chart.edges.map((e) => e.id), ...chart.nodes.flatMap((n) => n.rows.flatMap((r) => (r.transition === undefined ? [] : [r.transition.id])))];

describe("the Flow view's model, over a job written for it", () => {
  const { model } = modelOf(researchJob);

  it("puts the main path in a line of cards: who works there, in what role, on what model, what comes out", () => {
    const snapshot = { context: { models: { planner: "opus", researcher: "sonnet", checker: "opus", writer: "opus" } }, children: {} };
    expect(model.steps.map(({ state }) => [state.key, state.sort, textOf(state.flow?.role, snapshot), textOf(state.flow?.model, snapshot), textOf(state.flow?.gives, snapshot)])).toEqual([
      ["planning", "agent", "Planner", "opus", "3 to 6 questions"],
      ["planReady", "person", null, null, "approve, or change this"],
      ["searching", "agents", "Researchers", "sonnet", "findings with their quotes"],
      ["checking", "agent", "Checker", "opus", "a list of gaps"],
      ["writing", "agent", "Writer", "opus", "the report"],
      ["reportReady", "person", null, null, "approve, or change this"],
      ["done", "end", null, null, null],
    ]);
  });

  it("says each way forward by its description, and draws each way back as a loop", () => {
    expect(model.next.map((ways) => ways.map(text))).toEqual([["questions"], ["approved"], ["all ended"], ["no gaps, or no round left"], ["report"], ["approved"]]);
    expect(model.arcs.map((a) => [a.direction, a.legs.map((l) => l.step), a.target, a.ways.map(text)])).toEqual([
      ["back", [1], 0, ["change this"]],
      ["back", [3], 2, ["gaps, a round left"]],
      ["back", [5], 4, ["change this"]],
    ]);
  });

  it("puts the states off the path apart, with what leads to them in words and a mark on the cards that do", () => {
    const [needsYou, cancelled] = model.sides;
    expect(needsYou).toMatchObject({ letter: "A", failure: true, state: { key: "needsYou", sort: "person" } });
    expect(needsYou.entries.map((e) => [text(e.way), e.from])).toEqual([
      ["the agent failed", ["planning", "searching", "checking", "writing"]],
      ["nothing was found", ["searching"]],
    ]);
    // Four transitions in the same words are one line, its places in the path's order.
    expect(needsYou.exits.map((e) => [text(e.way), e.to, e.back])).toEqual([["try again", ["planning", "searching", "checking", "writing"], true]]);
    expect(model.steps.map((s) => s.marks.map((m) => [m.letter, m.failure, m.ways.map(text)]))).toEqual([
      [["A", true, ["the agent failed"]]],
      [],
      [["A", true, ["nothing was found", "the agent failed"]]],
      [["A", true, ["the agent failed"]]],
      [["A", true, ["the agent failed"]]],
      [],
      [],
    ]);
    // Taken from any state: said once, at the state it leads to, on no card.
    expect(cancelled).toMatchObject({ letter: null, failure: false, entries: [{ from: null }] });
    expect(waysOf(model).filter((w) => text(w) === "cancel")).toHaveLength(1);
  });

  it("lists what moves nothing, by state", () => {
    const planReady = model.others.find((o) => o.state === "planReady")!;
    expect(planReady.ways.map((w) => [text(w.way), w.to, w.way.sends[0].event])).toEqual([
      ["approve", null, "EVENTS.EXTERNAL.APPROVE"],
      ["change", null, "EVENTS.EXTERNAL.CHANGE"],
    ]);
    expect(model.otherCount).toBe(13);
  });

  it("marks a state only passed through, which no snapshot shows, and the arrows in and out of it", () => {
    const machine = createMachine({ id: "m", initial: "a", states: { a: { on: { go: "hop" } }, hop: { always: "b" }, b: {} } });
    const { chart, model: passing } = modelOf(machine);
    const session = RuntimeSession.of(machine);
    session.start();
    session.send({ type: "go" });
    const seen = new Set(session.entries.flatMap((e) => activeIds(machine, e.value!)));
    expect(seen.has("m.hop")).toBe(false);
    const visited = visitedStates(chart, seen, session.taken);
    expect(passing.steps.map((s) => flowStatus(s.state.id, new Set(activeIds(machine, session.snapshot!.value)), visited))).toEqual(["visited", "visited", "current"]);
    expect(passing.next.map((ways) => ways.some((w) => w.ids.some((id) => session.taken.has(id))))).toEqual([true, true]);
  });

  it("follows the run: the current state, the ones visited, the arrows taken, a loop's too", () => {
    const { chart } = modelOf(researchJob);
    const session = RuntimeSession.of(researchJob);
    session.start();
    const statuses = () => {
      const active = new Set(activeIds(researchJob, session.snapshot!.value));
      const seen = new Set(session.entries.flatMap((e) => activeIds(researchJob, e.value!)));
      const visited = visitedStates(chart, seen, session.taken);
      return [...model.steps, ...model.sides].map((s) => flowStatus(s.state.id, active, visited)[0] + flowStatus(s.state.id, active, visited)[1]).join(" ");
    };
    const progress = (i: number) => textOf(model.steps[i].state.flow?.progress, session.snapshot);
    const taken = () => model.arcs.map((a) => a.legs.some((l) => l.ids.some((id) => session.taken.has(id))));
    const send = (...types: string[]) => types.forEach((type) => session.send({ type }));

    expect(statuses()).toBe("cu co co co co co co co co");
    send("DONE", "EVENTS.EXTERNAL.CHANGE");
    expect(statuses()).toBe("cu vi co co co co co co co");
    expect(taken()).toEqual([true, false, false]);
    send("DONE", "EVENTS.EXTERNAL.APPROVE", "DONE");
    expect(progress(2)).toBe("1 of 3 ended");
    // The parent's snapshot is the same object while a child of it moves on.
    send("FAIL");
    expect(progress(2)).toBe("2 of 3 ended");
    send("DONE");
    expect(progress(3)).toBe("extra rounds used: 0 of 1");
    session.send({ type: "DONE", output: "gaps" });
    expect(statuses()).toBe("vi vi cu vi co co co co co");
    expect(taken()).toEqual([true, true, false]);
    send("DONE", "FAIL");
    expect(statuses()).toBe("vi vi vi vi co co co cu co");
    expect(textOf(model.sides[0].state.flow?.progress, session.snapshot)).toBe("checking");
    send("EVENTS.EXTERNAL.RETRY", "DONE", "DONE", "EVENTS.EXTERNAL.APPROVE");
    expect(statuses()).toBe("vi vi vi vi vi vi cu vi co");
    expect(session.snapshot!.status).toBe("done");
    // Back replays: the arrow of the event undone is not taken any more.
    const before = session.back();
    before.start();
    expect(model.next[5][0].ids.some((id) => session.taken.has(id))).toBe(true);
    expect(model.next[5][0].ids.some((id) => before.taken.has(id))).toBe(false);
    session.stop();
    before.stop();
  });
});

describe("the Flow view's model, over every machine of the shipped examples", () => {
  it.each(EXAMPLE_MACHINES)("%s: has every transition of the machine, and those from any state once", (_, machine) => {
    const { chart, model } = modelOf(machine);
    const ids = waysOf(model).flatMap((w) => w.ids);
    expect([...new Set(ids)].sort()).toEqual(everyId(chart).sort());
    const fromRoot = ids.filter((id) => id.startsWith(`${chart.rootId}::`));
    expect(new Set(fromRoot).size).toBe(fromRoot.length);
  });

  it.each(EXAMPLE_MACHINES)("%s: has every state, each once, and words for all of it", (_, machine) => {
    const { chart, model } = modelOf(machine);
    const states = [...model.steps, ...model.sides].flatMap(({ state }) => {
      const all = (s: typeof state): (typeof state)[] => [s, ...s.inside.flatMap(all)];
      return all(state);
    });
    expect(states.map((s) => s.id).sort()).toEqual(chart.nodes.filter((n) => n.id !== chart.rootId).map((n) => n.id).sort());
    for (const way of waysOf(model)) {
      expect(text(way), way.written.join()).not.toBe("");
      expect(text(way), way.written.join()).not.toMatch(/xstate\.|EVENTS\.|\bIF\b|machines\.flow/);
    }
  });

  it("says what a state is that doesn't say: what it runs, that it waits, that it passes on, what is inside", () => {
    const machineOf = (name: string) => modelOf(EXAMPLE_MACHINES.find(([n]) => n === name)![1]).model;
    const sorts = (m: FlowModel) => Object.fromEntries([...m.steps, ...m.sides].map(({ state }) => [state.key, [state.sort, ...state.runs]]));
    expect(sorts(machineOf("runtime-v1/draft/main.ts"))).toEqual({
      planned: ["waits"],
      approved: ["passes"],
      executing: ["runs", "agentSession"],
      qa: ["runs", "agentSession"],
      reviewing: ["runs", "agentSession"],
      merging: ["passes"],
      waitingForMerge: ["waits"],
      landing: ["runs", "lander"],
      landed: ["waits"],
      done: ["end"],
      mergingByAgent: ["runs", "mergeScript"],
      waitingOnLead: ["waits"],
    });
    expect(sorts(machineOf("orchestration/orchestrator/main.ts"))).toEqual({ idle: ["waits"], working: ["parallel"], done: ["end"], failed: ["waits"] });
    expect(sorts(machineOf("runtime-v1/draft/agentSession.ts"))).toMatchObject({ limitStopped: ["timer"], failed: ["stays"] });
  });

  it("tells a side state that leads on from one that goes back", () => {
    const { model } = modelOf(EXAMPLE_MACHINES.find(([n]) => n === "runtime-v1/draft/main.ts")![1]);
    expect(model.sides.map((s) => [s.state.key, s.exits.map((e) => [text(e.way), e.to, e.back])])).toEqual([
      ["mergingByAgent", [["done", ["landing"], false], ["failed", ["waitingForMerge"], false]]],
      ["waitingOnLead", [["retry", ["executing"], true]]],
    ]);
  });

  it("joins the steps going to the same one in the same words, and draws a skip ahead apart from a return", () => {
    const { model } = modelOf(EXAMPLE_MACHINES.find(([n]) => n === "runtime-v2/draft/main.ts")![1]);
    const key = (i: number) => model.steps[i].state.key;
    expect(model.arcs.map((a) => [a.direction, a.legs.map((l) => key(l.step)), key(a.target), a.ways.map(text)])).toEqual([
      ["ahead", ["executing"], "reviewing", ["otherwise"]],
      ["ahead", ["executing", "qa", "reviewing"], "landing", ["update, if facts say merged"]],
      ["back", ["reviewing"], "executing", ["revisions left"]],
    ]);
  });
});

describe("the Flow view's model, on odd machines", () => {
  it("lists a transition from any state to a step once, and says a gap in the path", () => {
    const { model } = of({ id: "m", initial: "a", meta: { mainPath: ["a", "c"] }, on: { restart: ".a", note: {} }, states: { a: { on: { go: "b" } }, b: { on: { on: "c" } }, c: {} } });
    expect(model.next).toEqual([[]]);
    expect(model.anywhere.map((a) => [text(a.way), a.to, a.in])).toEqual([["restart", "a", null]]);
    expect(model.others.map((o) => [o.state, o.ways.map((w) => text(w.way))])).toEqual([[null, ["note"]]]);
    expect(model.sides.map((s) => [s.state.key, s.exits.map((e) => [e.to, e.back])])).toEqual([["b", [[["c"], false]]]]);
  });

  it("names the states inside the cards an arrow leaves and arrives at", () => {
    const { model } = of({ id: "m", initial: "a", states: { a: { initial: "x", states: { x: { on: { go: "#y" } } } }, b: { initial: "w", states: { w: {}, y: { id: "y" } } } } });
    expect(model.next[0]).toMatchObject([{ from: ["x"], into: ["y"] }]);
  });

  it("takes a machine without states", () => {
    expect(of({ id: "m", on: { e: { actions: "x" } } }).model).toMatchObject({ steps: [], next: [], arcs: [], sides: [], otherCount: 1 });
  });

  it("letters its marks past Z", () => {
    expect([0, 25, 26, 27, 52].map(letterOf)).toEqual(["A", "Z", "AA", "AB", "BA"]);
  });
});

describe("a transition's words", () => {
  const wayTo = (states: object, guards?: object) => of({ id: "m", initial: "a", states, guards }).model;
  const said = (a: object) => wayTo({ a, b: {} }).next[0].map(text);

  it("are its description, else its event and guard made readable", () => {
    expect(said({ on: { go: { target: "b", description: "  all is well " } } })).toEqual(["all is well"]);
    expect(said({ on: { "EVENTS.EXTERNAL.SETTINGS.TOGGLE_QA": "b" } })).toEqual(["settings toggle qa"]);
    expect(said({ on: { go: { target: "b", guard: "someCondition" } } })).toEqual(["go, if some condition"]);
    expect(said({ on: { go: [{ target: "a", guard: "x" }, { target: "b" }] } })).toEqual(["go, otherwise"]);
    expect(said({ invoke: { src: "card", id: "card", onDone: { target: "b", guard: "approved" } } })).toEqual(["approved"]);
    expect(said({ invoke: { src: "card", id: "card", onDone: [{ target: "a", guard: "x" }, { target: "b" }] } })).toEqual(["otherwise"]);
    expect(said({ invoke: { src: "card", onError: "b" } })).toEqual(["failed"]);
    expect(said({ invoke: [{ src: "x", id: "x", onDone: "b" }, { src: "heartBeat" }] })).toEqual(["x done"]);
    expect(said({ after: { 2000: "b" } })).toEqual(["after 2s"]);
    expect(said({ after: { limitWait: "b" } })).toEqual(["after limit wait"]);
    expect(said({ always: "b" })).toEqual(["at once"]);
    expect(said({ on: { "*": "b" } })).toEqual(["any other event"]);
    expect(said({ on: { "mouse.*": "b" } })).toEqual(["any mouse event"]);
  });

  it("open up a guard's parameters and combinations, and call an inline one a condition", () => {
    expect(said({ on: { go: { target: "b", guard: { type: "failedAt", params: { state: "searching" } } } } })).toEqual(["go, if failed at searching"]);
    expect(said({ on: { go: { target: "b", guard: and(["isReady", not("isLate")]) } } })).toEqual(["go, if is ready and not is late"]);
    expect(said({ always: { target: "b", guard: () => true } })).toEqual(["a condition holds"]);
  });

  it("leave a name written with spaces as it is", () => {
    expect(plainName("toggle Slow-mode")).toBe("toggle Slow-mode");
    expect(plainName("factsSayPRMerged")).toBe("facts say pr merged");
    expect(plainName("...")).toBe("...");
  });

  it("are in the reader's language, a description as written", async () => {
    await i18n.changeLanguage("he");
    expect(said({ after: { 2000: "b" } })).toEqual(["אחרי 2s"]);
    expect(said({ always: { target: "b", description: "at last" } })).toEqual(["at last"]);
  });
});

describe("meta.flow", () => {
  it("is read part by part, what isn't as it should be left out", () => {
    expect(flowMetaOf(undefined)).toBeNull();
    expect(flowMetaOf({ flow: "agent" })).toBeNull();
    expect(flowMetaOf({ flow: { who: "robot", role: 3 } })).toBeNull();
    expect(flowMetaOf({ flow: { model: "opus" } })).toEqual({ model: "opus" });
    expect(flowMetaOf({ flow: { who: "script", role: 3, model: ["opus"], gives: "a file" } })).toEqual({ who: "script", gives: "a file" });
  });

  it("shows nothing for a function that throws or gives no words, and calls none without a snapshot", () => {
    const snapshot = { context: { n: 2 } };
    expect(textOf((({ context }: typeof snapshot) => `${context.n} left`) as never, snapshot)).toBe("2 left");
    for (const bad of [() => { throw new Error("no"); }, () => null, () => undefined, () => ({}), () => 3, () => "  ", async () => "late"]) expect(textOf(bad, snapshot)).toBeNull();
    expect(textOf(() => "x", null)).toBeNull();
    expect(textOf("words", null)).toBe("words");
  });
});
