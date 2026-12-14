import { setup, assign } from "xstate";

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
