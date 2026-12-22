// ─── The permission broker (§5a; idea 29 Q5, suggested: one broker per station, idea 17's one permission layer) ─
// A root-level service with systemId "permissions", as in v1; v1's "from" (a live ref) is now "caller" (an id).
// The decision is an ordered chain of guards, first match wins. In the app each guard reads the rules and the grant
// AT THAT MOMENT on the server: the two flags here are the simulator's stand-ins. The asker is never its own decider.
import { setup, assign, enqueueActions } from "xstate";

import type { Ask, Caller, Decision, Ev, PermissionEvent, Role, ExternalEvent } from "./events";

type PendingAsk = Ask & { caller: Caller; runId: number; role: Role; state: string };
type BrokerContext = {
  ruleAllows: boolean;
  awayPermission: boolean;
  // "Allow for this run": keyed by the run's durable handle.
  runRules: { runId: number; tool: string }[];
  pending: PendingAsk | null;
  // Everything decided, recorded (idea 17).
  decisions: { role: Role; kind: string; tool: string; decision: string; by: string }[];
};
type BrokerEvent = Ev<PermissionEvent, "EVENTS.PERMISSION.ASK"> | Ev<PermissionEvent, "EVENTS.PERMISSION.ASK.WITHDRAW"> | ExternalEvent;

/** A reviewer and QA are read-only (§5a.5). */
const READ_ONLY_ROLES = ["reviewer", "qa"];
const WRITE_TOOLS = ["Edit", "Write", "MultiEdit", "NotebookEdit"];
const writes = (ask: PendingAsk) =>
  WRITE_TOOLS.includes(ask.tool) || (ask.tool === "Bash" && String((ask.input as { command?: string } | undefined)?.command ?? "").includes("git push"));

export const permissionBroker = setup({
  types: {
    context: {} as BrokerContext,
    events: {} as BrokerEvent,
  },
  guards: {
    // 1. A read-only role asking to write is denied at once, whoever would be asked.
    readOnlyRole: ({ context }) => context.pending !== null && context.pending.kind === "permission" && READ_ONLY_ROLES.includes(context.pending.role) && writes(context.pending),
    // 2. A standing rule allows it (or an "allow for this run" from earlier in the same run): no card.
    ruleAllows: ({ context }) => {
      const ask = context.pending;
      if (ask === null || ask.kind !== "permission") return false;
      return context.ruleAllows || context.runRules.some((rule) => rule.runId === ask.runId && rule.tool === ask.tool);
    },
    // 3. The away box "permission" is in force: the lead decides in the user's place.
    awayPermissionInForce: ({ context }) => context.awayPermission,
    isPermission: ({ context }) => context.pending?.kind === "permission",
    isQuestion: ({ context }) => context.pending?.kind === "question",
    fromPendingAsker: ({ context, event }) => context.pending !== null && (event as Ev<PermissionEvent, "EVENTS.PERMISSION.ASK.WITHDRAW">).caller === context.pending.caller,
  },
  actions: {
    takeAsk: assign({
      pending: ({ event }) => {
        const e = event as Ev<PermissionEvent, "EVENTS.PERMISSION.ASK">;
        return { caller: e.caller, runId: e.runId, role: e.role, state: e.state, kind: e.kind, tool: e.tool, input: e.input };
      },
    }),
    // The answer goes to the asker by its id, and is recorded; the broker is free again.
    decide: enqueueActions(({ context, event, system, enqueue }, params: { decision: Decision; by: string; reason?: string }) => {
      const ask = context.pending;
      if (ask === null) return;
      const e = event as { reason?: string; answer?: string };
      const asker = system.get(ask.caller);
      const answer: Ev<PermissionEvent, "EVENTS.PERMISSION.ASK.RESULT"> = { type: "EVENTS.PERMISSION.ASK.RESULT", decision: params.decision, by: params.by, reason: params.reason ?? e.reason, answer: e.answer };
      if (asker) enqueue.sendTo(asker, answer);
      enqueue.assign({
        pending: null,
        decisions: [...context.decisions, { role: ask.role, kind: ask.kind, tool: ask.tool, decision: params.decision, by: params.by }],
      });
    }),
    addRunRule: assign({
      runRules: ({ context }) => (context.pending === null ? context.runRules : [...context.runRules, { runId: context.pending.runId, tool: context.pending.tool }]),
    }),
    // The asker gave up waiting (its ask expired): recorded too.
    forget: assign({
      decisions: ({ context }) =>
        context.pending === null ? context.decisions : [...context.decisions, { role: context.pending.role, kind: context.pending.kind, tool: context.pending.tool, decision: "expired", by: "timeout" }],
      pending: null,
    }),
  },
}).createMachine({
  id: "permissionBroker",
  meta: { mainPath: ["idle", "deciding", "waitingOnUser"] },
  context: { ruleAllows: false, awayPermission: false, runRules: [], pending: null, decisions: [] },
  initial: "idle",
  on: {
    "EVENTS.EXTERNAL.SETTINGS.TOGGLE_RULE_ALLOWS": { actions: assign({ ruleAllows: ({ context }) => !context.ruleAllows }) },
    "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AWAY_PERMISSION": { actions: assign({ awayPermission: ({ context }) => !context.awayPermission }) },
  },
  states: {
    // One pending ask at a time, as in v1: an ask while one waits is dropped (the asker times out). A queue later.
    idle: {
      on: { "EVENTS.PERMISSION.ASK": { target: "deciding", actions: "takeAsk" } },
    },
    // The chain, in order, first match wins.
    deciding: {
      always: [
        { guard: "readOnlyRole", target: "idle", actions: { type: "decide", params: { decision: "denied", by: "role", reason: "a read-only role can't write" } } },
        { guard: "ruleAllows", target: "idle", actions: { type: "decide", params: { decision: "allowed", by: "rule" } } },
        { guard: "awayPermissionInForce", target: "waitingOnLead" },
        { target: "waitingOnUser" },
      ],
    },
    // A card for the user. EVENTS.EXTERNAL.* says only that the answer comes from outside; the right says who may send
    // it: the user, or the lead within its grant.
    waitingOnUser: {
      tags: ["waitingOnUser"],
      on: {
        "EVENTS.EXTERNAL.PERMISSION.ALLOW_ONCE": { guard: "isPermission", target: "idle", actions: { type: "decide", params: { decision: "allowed", by: "you" } } },
        "EVENTS.EXTERNAL.PERMISSION.ALLOW_FOR_RUN": { guard: "isPermission", target: "idle", actions: ["addRunRule", { type: "decide", params: { decision: "allowed", by: "you" } }] },
        "EVENTS.EXTERNAL.PERMISSION.DENY": { target: "idle", actions: { type: "decide", params: { decision: "denied", by: "you" } } },
        "EVENTS.EXTERNAL.QUESTION.ANSWER": { guard: "isQuestion", target: "idle", actions: { type: "decide", params: { decision: "answered", by: "you" } } },
        "EVENTS.PERMISSION.ASK.WITHDRAW": { guard: "fromPendingAsker", target: "idle", actions: "forget" },
      },
    },
    // The lead decides, within the away grant (it reads the grant itself, each time), by the same events.
    waitingOnLead: {
      tags: ["waitingOnLead"],
      on: {
        "EVENTS.EXTERNAL.PERMISSION.ALLOW_ONCE": { guard: "isPermission", target: "idle", actions: { type: "decide", params: { decision: "allowed", by: "lead" } } },
        "EVENTS.EXTERNAL.PERMISSION.ALLOW_FOR_RUN": { guard: "isPermission", target: "idle", actions: ["addRunRule", { type: "decide", params: { decision: "allowed", by: "lead" } }] },
        "EVENTS.EXTERNAL.PERMISSION.DENY": { target: "idle", actions: { type: "decide", params: { decision: "denied", by: "lead" } } },
        "EVENTS.EXTERNAL.QUESTION.ANSWER": { guard: "isQuestion", target: "idle", actions: { type: "decide", params: { decision: "answered", by: "lead" } } },
        "EVENTS.PERMISSION.ASK.WITHDRAW": { guard: "fromPendingAsker", target: "idle", actions: "forget" },
      },
    },
  },
});
