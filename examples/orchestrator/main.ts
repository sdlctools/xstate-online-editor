import { setup, assign, fromPromise, fromCallback } from "xstate";

/** A pretend run: done after `ms` milliseconds, or failed when told to fail. */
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
