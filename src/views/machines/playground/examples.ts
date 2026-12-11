/**
 * **A Settle machine as a project's one file** (`main.ts`, `../projects/shipped.ts`): the config
 * `engine/gen-xstate.mjs` generated, with the guard and actions `engine.ts` gives it, deciding through the repo's
 * evaluator; its `payloads` export is a recorded case's facts, so FACTS works from the panel at once; its
 * `meta.mainPath` is the rules' states in order. The other examples are files on disk (`app/examples/`).
 */
import type { MachineDef } from "../engine";
import { EVALUATOR_MODULE } from "./compile";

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
