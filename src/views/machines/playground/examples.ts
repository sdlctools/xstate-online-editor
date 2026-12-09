/**
 * **The playground's examples**: code its menu puts in the editor. Each is a module as Stately's Code tab
 * exports it (TypeScript, `setup(...).createMachine(...)`), so each shows something the compile step accepts:
 * - `starter`: Stately's own starting machine — a transition, a guarded one with its ELSE, a parent with children,
 *   a transition out of the parent with an action;
 * - `orchestrator`: what a front end's actor does — an invoked promise (a pretend run) and an invoked callback
 *   (a heartbeat), an `after` timeout into a retry, retries counted in context and capped by a guard, a parallel
 *   state, final states and `onDone`; its root's `meta.mainPath` names the success path the Linear view draws;
 * - each of Settle's machines (`settleMachineCode`): the config `engine/gen-xstate.mjs` generated, with the guard
 *   and actions `engine.ts` gives it, deciding through the repo's evaluator; its `payloads` export is a recorded
 *   case's facts, so FACTS works from the panel at once; its `meta.mainPath` is the rules' states in order.
 */
import type { MachineDef } from "../engine";
import { EVALUATOR_MODULE } from "./compile";

export const STARTER_CODE = `import { setup, assign } from "xstate";

export const machine = setup({
  types: {
    context: {} as { count: number },
    events: {} as { type: "next" } | { type: "back" },
  },
  actions: {
    countUp: assign({ count: ({ context }) => context.count + 1 }),
    reset: assign({ count: 0 }),
  },
  guards: {
    "some condition": ({ context }) => context.count > 0,
  },
}).createMachine({
  id: "starter",
  context: { count: 0 },
  initial: "Initial state",
  states: {
    "Initial state": {
      on: {
        next: { target: "Another state", actions: "countUp" },
      },
    },
    "Another state": {
      on: {
        next: [
          { target: "Parent state", guard: "some condition" },
          { target: "Initial state" },
        ],
      },
    },
    "Parent state": {
      initial: "Child state",
      on: {
        back: { target: "Initial state", actions: "reset" },
      },
      states: {
        "Child state": {
          on: { next: "Another child state" },
        },
        "Another child state": {},
      },
    },
  },
});
`;

export const ORCHESTRATOR_CODE = `import { setup, assign, fromPromise, fromCallback } from "xstate";

/** A pretend run: done after \`ms\` milliseconds, or failed when told to fail. */
const fakeRun = fromPromise(async ({ input }: { input: { ms: number; fail: boolean } }) => {
  await new Promise((resolve) => setTimeout(resolve, input.ms));
  if (input.fail) throw new Error("the run failed");
  return { result: "built" };
});

/** A heartbeat while the run runs: a tick every half second. */
const heartbeat = fromCallback(({ sendBack }) => {
  const id = setInterval(() => sendBack({ type: "tick" }), 500);
  return () => clearInterval(id);
});

type Context = { retries: number; ticks: number; slow: boolean; fail: boolean; result: string | null };

export const machine = setup({
  types: {
    context: {} as Context,
    events: {} as
      | { type: "start" }
      | { type: "toggle slow" }
      | { type: "toggle fail" }
      | { type: "approve" }
      | { type: "cancel" }
      | { type: "start over" }
      | { type: "tick" },
  },
  actors: { fakeRun, heartbeat },
  delays: { timeout: 2000 },
  guards: {
    canRetry: ({ context }) => context.retries < 2,
  },
  actions: {
    countRetry: assign({ retries: ({ context }) => context.retries + 1 }),
    countTick: assign({ ticks: ({ context }) => context.ticks + 1 }),
    clear: assign({ retries: 0, ticks: 0, result: null }),
  },
}).createMachine({
  id: "orchestrator",
  // The success path the Linear view draws as its line; failed hangs under it as a branch.
  meta: { mainPath: ["idle", "working", "done"] },
  context: { retries: 0, ticks: 0, slow: false, fail: false, result: null },
  initial: "idle",
  states: {
    idle: {
      on: {
        start: { target: "working", actions: "clear" },
        "toggle slow": { actions: assign({ slow: ({ context }) => !context.slow }) },
        "toggle fail": { actions: assign({ fail: ({ context }) => !context.fail }) },
      },
    },
    working: {
      type: "parallel",
      on: { cancel: "idle" },
      onDone: "done",
      states: {
        run: {
          initial: "running",
          states: {
            running: {
              invoke: [
                {
                  id: "run",
                  src: "fakeRun",
                  input: ({ context }) => ({ ms: context.slow ? 4000 : 1000, fail: context.fail }),
                  onDone: {
                    target: "finished",
                    actions: assign({ result: ({ event }) => event.output.result }),
                  },
                  onError: "retrying",
                },
                { id: "heartbeat", src: "heartbeat" },
              ],
              on: { tick: { actions: "countTick" } },
              after: { timeout: "retrying" },
            },
            retrying: {
              always: [
                { guard: "canRetry", target: "running", actions: "countRetry" },
                { target: "#orchestrator.failed" },
              ],
            },
            finished: { type: "final" },
          },
        },
        review: {
          initial: "waiting",
          states: {
            waiting: { on: { approve: "approved" } },
            approved: { type: "final" },
          },
        },
      },
    },
    failed: {
      on: { "start over": "idle" },
    },
    done: { type: "final" },
  },
});
`;

/** A Settle machine as a module: its generated config, the implementations `engine.ts` gives, a sample FACTS. */
export function settleMachineCode(def: MachineDef): string {
  const sample = def.cases.find((c) => c.supported);
  const json = (value: unknown) => JSON.stringify(value, null, 2);
  return `// ${def.title}: the config engine/gen-xstate.mjs generates (machines/${def.id}), with the guard and
// actions views/machines/engine.ts gives it. Decisions come from the repository's own evaluator.
import { setup, assign } from "xstate";
import { decide } from "${EVALUATOR_MODULE}";

const rules = ${json(def.rules)};

const config = ${json(def.config)};

/** The Linear view's main path: the rules' states, in the lifecycle's order. */
const mainPath = ${json(def.rules.states.map((st) => st.id))};

export const machine = setup({
  guards: {
    isTarget: ({ context }, params: { target: string }) =>
      context.decision != null && context.decision.state === params.target,
  },
  actions: {
    assignFacts: assign(({ event }) => ({ facts: event.named, decision: decide(rules, event.named) })),
    announce: () => {},
    left: () => {},
  },
}).createMachine({ ...config, meta: { mainPath } });

/** What the panel sends with an event when its payload field is empty${sample ? `: case ${sample.n}, ${sample.name}` : ""}. */
export const payloads = {
  FACTS: ${sample ? json({ named: sample.named }).replace(/\n/g, "\n  ") : "{}"},
};
`;
}
