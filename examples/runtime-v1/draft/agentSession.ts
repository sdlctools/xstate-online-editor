// ─── The agent session (planner §4: Claude Code with a skill, a profile and a worktree) ─────────────────────────
// A small machine of its own (§5a.1): its states are its run row's. Simulated: the user sends the run's outcomes
// by picking this actor in the picker ("run finishes", "run fails", "run hits limit", "run asks permission", …).
import { setup, assign, sendTo, sendParent } from "xstate";

import type { Answer, Ask, Role } from "./types";

type SessionContext = { role: Role; state: string; ask: Ask | null; lastAnswer: Answer | null; verdict: "approved" | "changes" | null; limitStops: number };

export const agentSession = setup({
  types: {
    // The issue state it runs for travels with the role: the broker's chain reads both (§5a.5).
    input: {} as { role: Role; state: string },
    context: {} as SessionContext,
  },
  delays: {
    // A mechanical stop (usage limit, restart, lost session) waits, then resumes by itself (idea 13 Q3).
    limitWait: 2000,
    resumeDelay: 500,
    // How long an ask waits for an answer. The app's is an hour (JSW_ASK_TIMEOUT_S); 15 s here, to watch it expire.
    askTimeout: 15000,
  },
  actions: {
    takeAsk: assign({
      ask: ({ event }) => {
        const e = event as { type: string; tool?: string; input?: unknown; question?: string };
        return e.type === "run asks question"
          ? { kind: "question", tool: "AskUserQuestion", input: { question: e.question ?? "?" } }
          : { kind: "permission", tool: e.tool ?? "Bash", input: e.input ?? {} };
      },
    }),
    // The ask goes to the one permission layer (Q5, suggested: the broker), a system actor any run can reach by id.
    askBroker: sendTo(
      ({ system }) => system.get("permissions"),
      ({ context, self }) => ({ type: "ASK", from: self, role: context.role, state: context.state, ...context.ask }),
    ),
    // The issue machine is told, not moved (§5a.2): sendParent, not emit — emit reaches listeners outside the
    // system (the app's UI, a notifier), while the issue machine itself has to react (its "waiting on you" mark).
    tellParentAsking: sendParent(({ context }) => ({ type: "AGENT.ASKING", role: context.role, kind: context.ask?.kind, tool: context.ask?.tool })),
    tellParentAnswered: sendParent(({ context }) => ({ type: "AGENT.ANSWERED", role: context.role, decision: context.lastAnswer?.decision })),
    takeAnswer: assign({
      lastAnswer: ({ event }) => {
        const e = event as { type: string; by?: string; reason?: string; answer?: string };
        const decision = e.type === "PERMISSION.ALLOWED" ? "allowed" : e.type === "QUESTION.ANSWERED" ? "answered" : "denied";
        return { decision, by: e.by ?? "?", reason: e.reason, answer: e.answer };
      },
      ask: null,
    }),
    // An expired ask is a denial the run is told about; the broker drops it.
    takeExpiry: assign({ lastAnswer: { decision: "denied", by: "timeout", reason: "nobody answered in time" }, ask: null }),
    withdrawAsk: sendTo(({ system }) => system.get("permissions"), ({ self }) => ({ type: "ASK.WITHDRAWN", from: self })),
    countLimitStop: assign({ limitStops: ({ context }) => context.limitStops + 1 }),
    takeVerdict: assign({ verdict: ({ event }) => ((event as { verdict?: "approved" | "changes" }).verdict === "changes" ? "changes" : "approved") }),
    // A real failure THROWS: the actor ends in error, and its parent's invoke takes it as onError — as XState's own
    // fromPromise does. A final state with an "ok: false" output would make every onDone check a flag instead.
    failRun: ({ context }) => {
      throw new Error(context.role + " run failed");
    },
  },
}).createMachine({
  id: "agentSession",
  // Its success line, for the Linear view; the asks and the stops hang under it.
  meta: { mainPath: ["working", "finished"] },
  context: ({ input }) => ({ role: input.role, state: input.state, ask: null, lastAnswer: null, verdict: null, limitStops: 0 }),
  initial: "working",
  states: {
    // The fake run. Its outcomes are the user's to pick.
    working: {
      on: {
        "run finishes": { target: "finished", actions: "takeVerdict" },
        "run fails": "failed",
        "run hits limit": { target: "limitStopped", actions: "countLimitStop" },
        "run asks permission": { target: "asking", actions: "takeAsk" },
        // A question card (AskUserQuestion) takes the same path, its kind "question".
        "run asks question": { target: "asking", actions: "takeAsk" },
      },
    },
    // Paused inside a tool call (§5a): the run is alive, the issue still where it was.
    asking: {
      tags: ["waitingOnUser"],
      entry: ["askBroker", "tellParentAsking"],
      on: {
        "PERMISSION.ALLOWED": { target: "working", actions: ["takeAnswer", "tellParentAnswered"] },
        // A denial: the run is told why and goes on.
        "PERMISSION.DENIED": { target: "working", actions: ["takeAnswer", "tellParentAnswered"] },
        "QUESTION.ANSWERED": { target: "working", actions: ["takeAnswer", "tellParentAnswered"] },
      },
      after: { askTimeout: "expired" },
    },
    // A moment, not a wait: the denial recorded, the broker told, back to work.
    expired: {
      entry: ["withdrawAsk", "takeExpiry", "tellParentAnswered"],
      always: "working",
    },
    // A mechanical stop is not a failure: it resumes by itself, and the issue never sees it (idea 13 Q3).
    limitStopped: { after: { limitWait: "resuming" } },
    resuming: { after: { resumeDelay: "working" } },
    finished: { type: "final" },
    failed: { entry: "failRun" },
  },
  // What the issue reads on done: the role, and the reviewer's verdict.
  output: ({ context }) => ({ role: context.role, verdict: context.verdict }),
});
