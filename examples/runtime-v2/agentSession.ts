// ─── The agent session (§4, §5a.1) ──────────────────────────────────────────────────────────────────────────────
// Invoked per state (technique 6, main.ts) with input from the state. Its run is a request to the station
// (technique 3): RUN.START with its caller id, then the RESULT's runId — the durable handle, kept — then that run's
// EVENTS.RUN.*.
import { setup, assign, sendTo, sendParent } from "xstate";

import type { ApiReply, Ask, Caller, Decision, Ev, PermissionEvent, Role, RunEvent, Verdict } from "./events";
import { toBroker, toStation } from "./ids";

export type AgentInput = { role: Role; state: string; caller: Caller; round: number };
type Answer = { decision: Decision; by: string; reason?: string; answer?: string };
type SessionContext = AgentInput & { runId: number | null; ask: Ask | null; lastAnswer: Answer | null; verdict: Verdict | null; limitStops: number };
type SessionEvent = Ev<ApiReply, "EVENTS.API.RUN.START.RESULT"> | RunEvent | Ev<PermissionEvent, "EVENTS.PERMISSION.ASK.RESULT">;

export const agentSession = setup({
  types: {
    input: {} as AgentInput,
    context: {} as SessionContext,
    events: {} as SessionEvent,
  },
  delays: {
    // A mechanical stop (usage limit, restart, lost session) waits, then resumes by itself (idea 13 Q3).
    limitWait: 2000,
    // The app's is an hour (JSW_ASK_TIMEOUT_S); 15 s here, to watch it expire.
    askTimeout: 15000,
  },
  actions: {
    // round: the state's entry count, the "attempt" of the app's idempotency key (machine + state + attempt, §6.1).
    startRun: sendTo(toStation, ({ context }) => ({ type: "EVENTS.API.RUN.START", caller: context.caller, role: context.role, state: context.state, round: context.round })),
    takeRunId: assign({ runId: ({ event }) => (event as Ev<ApiReply, "EVENTS.API.RUN.START.RESULT">).runId }),
    takeAsk: assign({
      ask: ({ event }): Ask => {
        const e = event as Ev<RunEvent, "EVENTS.RUN.ASK.PERMISSION"> | Ev<RunEvent, "EVENTS.RUN.ASK.QUESTION">;
        return e.type === "EVENTS.RUN.ASK.QUESTION"
          ? { kind: "question", tool: "AskUserQuestion", input: { question: e.question } }
          : { kind: "permission", tool: e.tool, input: e.input };
      },
    }),
    // The run's role and the issue state travel with the ask: the broker's chain reads both (§5a.5).
    askBroker: sendTo(toBroker, ({ context }) => ({ type: "EVENTS.PERMISSION.ASK", caller: context.caller, runId: context.runId, role: context.role, state: context.state, ...context.ask })),
    withdrawAsk: sendTo(toBroker, ({ context }) => ({ type: "EVENTS.PERMISSION.ASK.WITHDRAW", caller: context.caller })),
    // The decision goes back to the run through the station: the run is paused inside a tool call on the server.
    answerRun: sendTo(toStation, ({ context }) => ({ type: "EVENTS.API.RUN.ANSWER", caller: context.caller, runId: context.runId, decision: context.lastAnswer?.decision })),
    // The issue is told, not moved (§5a.2). Its invoker is its parent by structure (restored with it): no id needed.
    tellIssueAsking: sendParent(({ context }) => ({ type: "EVENTS.AGENT.ASKING", role: context.role, kind: context.ask?.kind, tool: context.ask?.tool })),
    tellIssueAnswered: sendParent(({ context }) => ({ type: "EVENTS.AGENT.ANSWERED", role: context.role, decision: context.lastAnswer?.decision })),
    takeAnswer: assign({
      lastAnswer: ({ event }) => {
        const e = event as Ev<PermissionEvent, "EVENTS.PERMISSION.ASK.RESULT">;
        return { decision: e.decision, by: e.by, reason: e.reason, answer: e.answer };
      },
      ask: null,
    }),
    takeExpiry: assign({ lastAnswer: { decision: "denied", by: "timeout", reason: "nobody answered in time" }, ask: null }),
    countLimitStop: assign({ limitStops: ({ context }) => context.limitStops + 1 }),
    resumeRun: sendTo(toStation, ({ context }) => ({ type: "EVENTS.API.RUN.RESUME", caller: context.caller, runId: context.runId })),
    takeVerdict: assign({ verdict: ({ event }) => ((event as Ev<RunEvent, "EVENTS.RUN.FINISHED">).verdict === "changes" ? "changes" : "approved") }),
    // A real failure THROWS, as v1's does: the issue's invoke takes it as onError.
    failRun: ({ context }) => {
      throw new Error(context.role + " run failed");
    },
  },
}).createMachine({
  id: "agentSession",
  meta: { mainPath: ["starting", "working", "finished"] },
  context: ({ input }) => ({ ...input, runId: null, ask: null, lastAnswer: null, verdict: null, limitStops: 0 }),
  initial: "starting",
  // Leaving the state no longer cancels the run by itself (technique 3's cost, against v1's invoke). Why the cancel
  // isn't this machine's own exit: XState v5 runs no exit actions in a child it stops, so the issue's state sends it
  // on its exit (the same moment), unless the run already ended.
  states: {
    // Queued: waiting for the handle.
    starting: {
      entry: "startRun",
      on: { "EVENTS.API.RUN.START.RESULT": { target: "working", actions: "takeRunId" } },
    },
    working: {
      on: {
        "EVENTS.RUN.FINISHED": { target: "finished", actions: "takeVerdict" },
        "EVENTS.RUN.FAILED": "failed",
        "EVENTS.RUN.LIMIT.REACHED": { target: "limitStopped", actions: "countLimitStop" },
        "EVENTS.RUN.ASK.PERMISSION": { target: "asking", actions: "takeAsk" },
        // A question card (AskUserQuestion) takes the same path, its kind "question".
        "EVENTS.RUN.ASK.QUESTION": { target: "asking", actions: "takeAsk" },
      },
    },
    // Paused inside a tool call (§5a): the run is alive, the issue still where it was.
    asking: {
      tags: ["waitingOnUser"],
      entry: ["askBroker", "tellIssueAsking"],
      on: { "EVENTS.PERMISSION.ASK.RESULT": { target: "working", actions: ["takeAnswer", "answerRun", "tellIssueAnswered"] } },
      after: { askTimeout: "expired" },
    },
    // A moment: the denial recorded, the broker and the run told, back to work.
    expired: {
      entry: ["withdrawAsk", "takeExpiry", "answerRun", "tellIssueAnswered"],
      always: "working",
    },
    // A mechanical stop is not a failure: the session asks the station to resume, and the issue never sees it.
    limitStopped: {
      after: { limitWait: "resuming" },
      // Resumed from elsewhere (the user, a restart's re-attach): the run's own report.
      on: { "EVENTS.RUN.RESUMED": "working" },
    },
    resuming: {
      entry: "resumeRun",
      on: { "EVENTS.RUN.RESUMED": "working" },
    },
    finished: { type: "final" },
    failed: { entry: "failRun" },
  },
  output: ({ context }) => ({ role: context.role, runId: context.runId, verdict: context.verdict }),
});
