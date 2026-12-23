import { createMachine } from "xstate";

/** No `meta.input`, no `meta.flow`, no context. */
export const machine = createMachine({
  id: "plain",
  initial: "first",
  states: {
    first: { on: { NEXT: "second" } },
    second: { on: { NEXT: "third", BACK: "first" } },
    third: { type: "final" },
  },
});
