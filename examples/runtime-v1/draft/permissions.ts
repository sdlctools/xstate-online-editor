// ─── The permission broker (§5a; idea 29 Q5, suggested: one broker per station, idea 17's one permission layer) ─
// Invoked at the issue's root with systemId "permissions", so every run's asks reach it by id. The decision is an
// ordered chain of guards, first match wins. In the app each guard reads the rules and the grant AT THAT MOMENT on
// the server, never a copy in context: the flags here (ruleAllows, awayPermission) are the simulator's stand-ins.
// The asker can never be its own decider: the chain lives here, not in the session.
import { setup, assign, enqueueActions } from "xstate";

import type { Ask, Role } from "./types";

type PendingAsk = Ask & { from: any; run: string; role: Role; state: string };
type BrokerContext = {
  ruleAllows: boolean;
  awayPermission: boolean;
  // "Allow for this run": per run (the asker's session), per tool. Today's app also matches Bash by exact string.
  runRules: { run: string; role: Role; tool: string }[];
  pending: PendingAsk | null;
  // Everything decided, recorded (idea 17).
  decisions: { role: Role; kind: string; tool: string; decision: string; by: string }[];
};

/** A reviewer and QA are read-only (§5a.5). */
const READ_ONLY_ROLES = ["reviewer", "qa"];
const WRITE_TOOLS = ["Edit", "Write", "MultiEdit", "NotebookEdit"];
const writes = (ask: PendingAsk) =>
  WRITE_TOOLS.includes(ask.tool) || (ask.tool === "Bash" && String((ask.input as { command?: string } | undefined)?.command ?? "").includes("git push"));

const REPLY = { allowed: "PERMISSION.ALLOWED", denied: "PERMISSION.DENIED", answered: "QUESTION.ANSWERED" } as const;

export const permissionBroker = setup({
  types: {
    context: {} as BrokerContext,
  },
  guards: {
    // 1. A read-only role asking to write is denied at once, whoever would be asked.
    readOnlyRole: ({ context }) => context.pending !== null && context.pending.kind === "permission" && READ_ONLY_ROLES.includes(context.pending.role) && writes(context.pending),
    // 2. A standing rule allows it (or an "allow for this run" from earlier in the same run): no card.
    ruleAllows: ({ context }) => {
      const ask = context.pending;
      if (ask === null || ask.kind !== "permission") return false;
      return context.ruleAllows || context.runRules.some((rule) => rule.run === ask.run && rule.tool === ask.tool);
    },
    // 3. The away box "permission" is in force: the lead decides in the user's place.
    awayPermissionInForce: ({ context }) => context.awayPermission,
    isPermission: ({ context }) => context.pending?.kind === "permission",
    isQuestion: ({ context }) => context.pending?.kind === "question",
    fromPendingAsker: ({ context, event }) => context.pending !== null && (event as { from?: { sessionId?: string } }).from?.sessionId === context.pending.run,
  },
  actions: {
    takeAsk: assign({
      pending: ({ event }) => {
        const e = event as unknown as PendingAsk & { from: { sessionId: string } };
        return { from: e.from, run: e.from.sessionId, role: e.role, state: e.state, kind: e.kind, tool: e.tool, input: e.input };
      },
    }),
    // The answer goes back to the asker's own ref, and is recorded; the broker is free again.
    decide: enqueueActions(({ context, event, enqueue }, params: { decision: "allowed" | "denied" | "answered"; by: string; reason?: string }) => {
      const ask = context.pending;
      if (ask === null) return;
      const e = event as { reason?: string; answer?: string };
      const reply = { type: REPLY[params.decision], by: params.by, reason: params.reason ?? e.reason, answer: e.answer };
      if (ask.from) enqueue.sendTo(ask.from, reply);
      enqueue.assign({
        pending: null,
        decisions: [...context.decisions, { role: ask.role, kind: ask.kind, tool: ask.tool, decision: params.decision, by: params.by }],
      });
    }),
    addRunRule: assign({
      runRules: ({ context }) => (context.pending === null ? context.runRules : [...context.runRules, { run: context.pending.run, role: context.pending.role, tool: context.pending.tool }]),
    }),
    // The asker gave up waiting (its ask expired): recorded too, and the broker is free again.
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
  // The simulator's stand-ins for the rules and the grant, toggled from here at any time.
  on: {
    "toggle rule allows": { actions: assign({ ruleAllows: ({ context }) => !context.ruleAllows }) },
    "toggle away permission": { actions: assign({ awayPermission: ({ context }) => !context.awayPermission }) },
  },
  states: {
    // One pending ask at a time for v1: an ASK while one waits is dropped (the asker times out). A queue later.
    idle: {
      on: { ASK: { target: "deciding", actions: "takeAsk" } },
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
    // A card for the user.
    waitingOnUser: {
      tags: ["waitingOnUser"],
      on: {
        "allow once": { guard: "isPermission", target: "idle", actions: { type: "decide", params: { decision: "allowed", by: "you" } } },
        "allow for run": { guard: "isPermission", target: "idle", actions: ["addRunRule", { type: "decide", params: { decision: "allowed", by: "you" } }] },
        deny: { target: "idle", actions: { type: "decide", params: { decision: "denied", by: "you" } } },
        answer: { guard: "isQuestion", target: "idle", actions: { type: "decide", params: { decision: "answered", by: "you" } } },
        "ASK.WITHDRAWN": { guard: "fromPendingAsker", target: "idle", actions: "forget" },
      },
    },
    // The lead decides, within the away grant (it reads the grant itself, each time).
    waitingOnLead: {
      tags: ["waitingOnLead"],
      on: {
        "allow once": { guard: "isPermission", target: "idle", actions: { type: "decide", params: { decision: "allowed", by: "lead" } } },
        "allow for run": { guard: "isPermission", target: "idle", actions: ["addRunRule", { type: "decide", params: { decision: "allowed", by: "lead" } }] },
        deny: { target: "idle", actions: { type: "decide", params: { decision: "denied", by: "lead" } } },
        answer: { guard: "isQuestion", target: "idle", actions: { type: "decide", params: { decision: "answered", by: "lead" } } },
        "ASK.WITHDRAWN": { guard: "fromPendingAsker", target: "idle", actions: "forget" },
      },
    },
  },
});
