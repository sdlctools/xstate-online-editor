import { assign, sendTo, setup } from "xstate";

/** An agent's run, ended by the page's events: DONE ends it, FAIL breaks it. */
const agent = setup({
  types: { events: {} as { type: "DONE" } | { type: "FAIL" }, context: {} as { task: string; log: { at: number; text: string }[] } },
  actions: {
    break: () => {
      throw new Error("the run failed");
    },
  },
}).createMachine({
  id: "agent",
  context: { task: "read", log: [{ at: 1, text: "started" }] },
  initial: "working",
  states: { working: { on: { DONE: "ended", FAIL: { actions: "break" } } }, ended: { type: "final" } },
});

const role = (title: string) => ({
  title,
  type: "object",
  required: ["model", "effort"],
  additionalProperties: false,
  properties: {
    model: { title: "Model", type: "string", enum: ["opus", "sonnet", "fable"] },
    effort: { title: "Effort", type: "string", enum: ["low", "medium", "high"] },
  },
});
const inputSchema = {
  type: "object",
  required: ["topic", "extraRounds", "roles"],
  additionalProperties: false,
  properties: {
    topic: { title: "Topic", type: "string", minLength: 1, default: "Maps" },
    extraRounds: { title: "Extra rounds", type: "integer", minimum: 0, maximum: 5, default: 1 },
    site: { title: "Site", type: "string", format: "uri" },
    hints: { title: "Hints", type: "array", items: { type: "object" } },
    roles: {
      title: "Roles",
      type: "object",
      required: ["planner", "writer"],
      additionalProperties: false,
      properties: { planner: role("Planner"), writer: role("Writer") },
      default: { planner: { model: "opus", effort: "high" }, writer: { model: "opus", effort: "high" } },
    },
  },
};

type Role = { model: string; effort: string };
type Input = { topic: string; extraRounds: number; hints?: unknown[]; roles: { planner: Role; writer: Role } };
type Context = Input & { rounds: number; brief: string; last?: string };
type Snap = { context: Context };
const modelOf = (name: "planner" | "writer") => ({ context }: Snap) => `${context.roles[name].model} · ${context.roles[name].effort}`;
const toAgent = { DONE: { actions: "toAgent" }, FAIL: { actions: "toAgent" } } as const;

export const machine = setup({
  types: { context: {} as Context, input: {} as Input },
  actors: { agent },
  actions: { toAgent: sendTo("agent", ({ event }) => event) },
}).createMachine({
  id: "job",
  meta: { input: inputSchema, mainPath: ["planning", "planReady", "writing", "reportReady", "done"] },
  context: ({ input }) => ({ ...input, rounds: 0, brief: "A long brief. ".repeat(40).trim() }),
  initial: "planning",
  on: { CANCEL: { target: ".cancelled", description: "cancel" } },
  states: {
    planning: {
      description: "Reads the topic and asks the questions",
      meta: { flow: { who: "agent", role: "Planner", model: modelOf("planner"), gives: "3 to 6 questions", progress: ({ context }: Snap) => `round ${context.rounds}` } },
      invoke: { id: "agent", src: "agent", onDone: { target: "planReady", description: "questions" }, onError: { target: "needsYou", description: "the agent failed" } },
      on: toAgent,
    },
    planReady: {
      meta: { flow: { who: "person", gives: "approve, or change this" } },
      on: {
        APPROVE: { target: "writing", description: "approved", actions: assign({ last: "approved" }) },
        CHANGE: { target: "planning", description: "change this", actions: assign({ rounds: ({ context }) => context.rounds + 1 }) },
      },
    },
    writing: {
      meta: {
        flow: {
          who: "agent",
          role: "Writer",
          model: modelOf("writer"),
          // One that throws shows nothing.
          gives: () => {
            throw new Error("no words");
          },
        },
      },
      invoke: { id: "agent", src: "agent", onDone: { target: "reportReady", description: "report" }, onError: { target: "needsYou", description: "the agent failed" } },
      on: toAgent,
    },
    reportReady: {
      meta: { flow: { who: "person", gives: "approve, or change this" } },
      on: { APPROVE: { target: "done", description: "approved" }, CHANGE: { target: "writing", description: "change this" } },
    },
    needsYou: { meta: { flow: { who: "person", gives: "try again" } }, on: { RETRY: { target: "planning", description: "try again" } } },
    done: { type: "final" },
    cancelled: { type: "final" },
  },
});
