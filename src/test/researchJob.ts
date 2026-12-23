/**
 * **A research job, for the Flow view's tests**: the shape of a machine written for that view — a main path of agents
 * and of a person's answers, `description`s on the transitions, `meta.flow` on the states with words and functions of
 * the snapshot, two loops back, a state every agent's failure leads to and a retry out of it to the step that failed, a
 * cancel from any state. Its blocks are ended by the test's events.
 */
import { assign, enqueueActions, sendTo, setup } from "xstate";

type Step = "planning" | "searching" | "checking" | "writing";
type Done = { type: "DONE"; output?: unknown };
type Fail = { type: "FAIL" };
type Context = { models: Record<string, string>; toSearch: string[]; gaps: string[]; rounds: number; extraRounds: number; failedAt: Step | null };
type FlowOf = { context: Context; children: Record<string, { getSnapshot: () => { context?: unknown } } | undefined> };

const agent = setup({
  types: { events: {} as Done | Fail, context: {} as { answer: unknown }, output: {} as unknown },
  actions: {
    fail: () => {
      throw new Error("the run failed");
    },
  },
}).createMachine({
  id: "agent",
  context: { answer: null },
  initial: "working",
  states: {
    working: { on: { DONE: { target: "ended", actions: assign({ answer: ({ event }) => event.output }) }, FAIL: { actions: "fail" } } },
    ended: { type: "final" },
  },
  output: ({ context }: { context: { answer: unknown } }) => context.answer,
});

type Ended = { ok: boolean };
const agents = setup({
  types: { input: {} as { tasks: string[] }, context: {} as { tasks: string[]; ended: Ended[] }, output: {} as Ended[] },
  actors: { agent },
}).createMachine({
  id: "agents",
  context: ({ input }) => ({ tasks: input.tasks, ended: [] }),
  entry: enqueueActions(({ context, enqueue }) => {
    for (const task of context.tasks) enqueue.spawnChild("agent", { id: task });
  }),
  initial: "working",
  states: {
    working: {
      always: { guard: ({ context }) => context.ended.length === context.tasks.length, target: "ended" },
      on: {
        DONE: { actions: sendTo(({ context }) => context.tasks[context.ended.length], ({ event }) => event) },
        FAIL: { actions: sendTo(({ context }) => context.tasks[context.ended.length], ({ event }) => event) },
        "xstate.done.actor.*": { actions: assign({ ended: ({ context }) => [...context.ended, { ok: true }] }) },
        "xstate.error.actor.*": { actions: assign({ ended: ({ context }) => [...context.ended, { ok: false }] }) },
      },
    },
    ended: { type: "final" },
  },
  output: ({ context }) => context.ended,
});

const ask = setup({
  types: { context: {} as { answer: string }, events: {} as { type: "ANSWER"; answer: string }, output: {} as string },
}).createMachine({
  id: "ask",
  context: { answer: "" },
  initial: "waiting",
  states: {
    waiting: { on: { ANSWER: { target: "answered", actions: assign({ answer: ({ event }) => event.answer }) } } },
    answered: { type: "final" },
  },
  output: ({ context }) => context.answer,
});

const flow = (it: Record<string, unknown>) => ({ flow: it });
const role = (name: string, title: string) => ({ role: title, model: ({ context }: FlowOf) => context.models[name] });
const outputOf = (event: unknown) => (event as { output?: unknown }).output;
const toAgent = { DONE: { actions: "toAgent" }, FAIL: { actions: "toAgent" } } as const;
const answers = { "EVENTS.EXTERNAL.APPROVE": { actions: { type: "answer", params: { answer: "approve" } } }, "EVENTS.EXTERNAL.CHANGE": { actions: { type: "answer", params: { answer: "change" } } } } as const;
const failed = (at: Step) => ({ target: "needsYou", description: "the agent failed", actions: { type: "noteFailure", params: { at } } }) as const;

export const researchJob = setup({
  types: { context: {} as Context },
  actors: { agent, agents, ask },
  guards: {
    approved: ({ event }) => outputOf(event) === "approve",
    nothingFound: ({ event }) => (outputOf(event) as Ended[]).every((e) => !e.ok),
    gapsAndRoundsLeft: ({ context, event }) => outputOf(event) === "gaps" && context.rounds < context.extraRounds,
    failedAt: ({ context }, params: { state: Step }) => context.failedAt === params.state,
  },
  actions: {
    noteFailure: assign({ failedAt: (_, params: { at: Step }) => params.at }),
    nextRound: assign({ rounds: ({ context }) => context.rounds + 1, toSearch: ["gap 1"] }),
    toAgent: sendTo("agent", ({ event }) => event),
    answer: sendTo("card", (_, params: { answer: string }) => ({ type: "ANSWER", answer: params.answer })),
  },
}).createMachine({
  id: "job",
  meta: { mainPath: ["planning", "planReady", "searching", "checking", "writing", "reportReady", "done"] },
  context: { models: { planner: "opus · high", researcher: "sonnet · medium", checker: "opus · high", writer: "opus · high" }, toSearch: ["q1", "q2", "q3"], gaps: [], rounds: 0, extraRounds: 1, failedAt: null },
  initial: "planning",
  on: { "EVENTS.EXTERNAL.CANCEL": { target: ".cancelled", description: "cancel" } },
  states: {
    planning: {
      meta: flow({ who: "agent", ...role("planner", "Planner"), gives: "3 to 6 questions" }),
      invoke: { id: "agent", src: "agent", onDone: { target: "planReady", description: "questions" }, onError: failed("planning") },
      on: toAgent,
    },
    planReady: {
      meta: flow({ who: "person", gives: "approve, or change this" }),
      invoke: { id: "card", src: "ask", onDone: [{ guard: "approved", target: "searching", description: "approved" }, { target: "planning", description: "change this" }] },
      on: answers,
    },
    searching: {
      meta: flow({
        who: "agents",
        ...role("researcher", "Researchers"),
        gives: "findings with their quotes",
        progress: ({ children }: FlowOf) => {
          const at = children.agent?.getSnapshot().context as { ended: unknown[]; tasks: unknown[] };
          return `${at.ended.length} of ${at.tasks.length} ended`;
        },
      }),
      invoke: {
        id: "agent",
        src: "agents",
        input: ({ context }) => ({ tasks: context.toSearch }),
        onDone: [{ guard: "nothingFound", target: "needsYou", description: "nothing was found", actions: { type: "noteFailure", params: { at: "searching" } } }, { target: "checking", description: "all ended" }],
        onError: failed("searching"),
      },
      on: toAgent,
    },
    checking: {
      meta: flow({ who: "agent", ...role("checker", "Checker"), gives: "a list of gaps", progress: ({ context }: FlowOf) => `extra rounds used: ${context.rounds} of ${context.extraRounds}` }),
      invoke: {
        id: "agent",
        src: "agent",
        onDone: [{ guard: "gapsAndRoundsLeft", target: "searching", description: "gaps, a round left", actions: "nextRound" }, { target: "writing", description: "no gaps, or no round left" }],
        onError: failed("checking"),
      },
      on: toAgent,
    },
    writing: {
      meta: flow({ who: "agent", ...role("writer", "Writer"), gives: "the report" }),
      invoke: { id: "agent", src: "agent", onDone: { target: "reportReady", description: "report" }, onError: failed("writing") },
      on: toAgent,
    },
    reportReady: {
      meta: flow({ who: "person", gives: "approve, or change this" }),
      invoke: { id: "card", src: "ask", onDone: [{ guard: "approved", target: "done", description: "approved" }, { target: "writing", description: "change this" }] },
      on: answers,
    },
    needsYou: {
      meta: flow({ who: "person", gives: "try that step again", progress: ({ context }: FlowOf) => context.failedAt }),
      invoke: {
        id: "card",
        src: "ask",
        onDone: [
          { guard: { type: "failedAt", params: { state: "searching" } }, target: "searching", description: "try again" },
          { guard: { type: "failedAt", params: { state: "checking" } }, target: "checking", description: "try again" },
          { guard: { type: "failedAt", params: { state: "writing" } }, target: "writing", description: "try again" },
          { target: "planning", description: "try again" },
        ],
      },
      on: { "EVENTS.EXTERNAL.RETRY": { actions: { type: "answer", params: { answer: "retry" } } } },
    },
    done: { type: "final" },
    cancelled: { type: "final" },
  },
});
