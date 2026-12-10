/**
 * **Runtime v2's draft machine**: Runtime v1's issue flow (`../runtime-v1/draftMachine.ts`) reworked with the
 * techniques of the user's own XState code — namespaced events typed by origin, one gateway at the root, runs as
 * requests to it, addressing by stable ids, gates as parallel states of finals, feature machines invoked per state —
 * as the module the Playground's compile step takes (TypeScript, `setup(...).createMachine(...)`, only `xstate`
 * imported). The page's first example and the one it opens on; its comments carry the design's reasons (the planner:
 * `backlog/xstate-agentic-runtime-planner/README.md` §3–§5c in the workspace).
 *
 * A string, as the Playground's own examples are: it is the editor's text. Its tests (`runtimeV2.test.ts`) compile it
 * and run it with a real actor. The issue is the root registered as `systemId: "issue"` (the page registers a root by
 * its machine's id, `RuntimeSession.of(..., { systemId })`), so the station can answer it by id.
 */
export const RUNTIME_V2_DRAFT = `// Runtime v2: Runtime v1's issue flow, reworked with the techniques of the user's own XState code (planner §5c).
// Kept from v1 (§3, §5a, §5b): the main line, the revisions, waitingOnLead, the agent session's working / asking /
// limitStopped / resuming, and the permission broker's decision chain.
// To move the world, pick "station" in the Actor picker: every EVENTS.SIM.* button is there.
//
// The techniques taken, each for a reason of this design:
// 1. Namespaced events typed by origin: the namespace says who may send an event (rights by namespace, below).
// 2. One gateway at the root, "station": the one seam between the machines and the app, so the simulator swaps ONE
//    machine for the world instead of a fake per actor ("one machine JSON, two implementations" becomes one seam).
// 3. A run is a request to the gateway, not an invoked promise: the run lives on the server (its row, its runId),
//    not in a state's lifetime, which is what a restart needs (§6.1).
// 4. Addressing by stable ids (systemId strings), never live refs (self): an id survives a restart and a persisted
//    snapshot, a ref does not.
// 5. Gates as a parallel state of finals: each prerequisite waits for its own event, so nothing hangs on an "always"
//    guard nobody re-checks (§5b), and the chart shows which prerequisite holds the gate.
// 6. Feature machines invoked per state, with input from the state (the agent sessions).
// Left out on purpose:
// - a console.log on every state's entry and exit (§5c.7): the audit trail belongs in ONE inspect hook that writes
//   the app's events, not a line per state (the Status tab's log is that hook here);
// - createActorContext per machine: React plumbing, nothing a runtime design needs;
// - parent_ref in a child's input: a live ref again (technique 4 replaces it).
import { setup, assign, sendTo, sendParent, enqueueActions } from "xstate";

// ─── Events, by origin (technique 1) ────────────────────────────────────────────────────────────────────────────
// EVENTS.<DOMAIN>.<NOUN>.<VERB>; a reply is its request's name plus ".RESULT". The namespace says who may send an
// event, so the app checks the sender with ONE guard per namespace, never one per event:
//   EVENTS.USER.*        the user, or the lead within its away grant (jsw's rights, read at that moment)
//   EVENTS.RUN.*         a run's own report, routed by the station to the run's caller
//   EVENTS.API.*         requests to the station and its replies: machines only
//   EVENTS.PERMISSION.*  asks to the broker and its answers: machines only
//   EVENTS.AGENT.*       an agent session telling its issue: machines only
//   EVENTS.FACTS.UPDATE  the sync (idea 29 Q4 (b): the facts have the last word)
//   EVENTS.SIM.*         the simulator's fake station only: they stand in for the world
// The types document the shapes (the Playground strips them). They check nothing at run time, so in the app the
// station validates whatever arrives from outside (§5c).

/** A stable id: a systemId. In the app, "issue:JSW-120", "run:617". */
type Caller = string;
type Role = "executor" | "qa" | "reviewer";
type Verdict = "approved" | "changes";
type Decision = "allowed" | "denied" | "answered";
/** What the sync reads off Jira, git and the PRs; every update carries all of it. */
type Facts = { checksGreen: boolean; merged: boolean; dependencies: string[] };

type UserEvent =
  | { type: "EVENTS.USER.APPROVE" }
  | { type: "EVENTS.USER.EXECUTE" }
  | { type: "EVENTS.USER.MERGE" }
  | { type: "EVENTS.USER.DONE" }
  | { type: "EVENTS.USER.RETRY" }
  | { type: "EVENTS.USER.PERMISSION.ALLOW_ONCE" }
  | { type: "EVENTS.USER.PERMISSION.ALLOW_FOR_RUN" }
  | { type: "EVENTS.USER.PERMISSION.DENY"; reason?: string }
  | { type: "EVENTS.USER.QUESTION.ANSWER"; answer: string }
  // The settings (idea 13 Q5, idea 29 Q6), and the broker's stand-ins for the standing rules and the away grant.
  | { type: "EVENTS.USER.SETTINGS.TOGGLE_AUTO_START" }
  | { type: "EVENTS.USER.SETTINGS.TOGGLE_QA" }
  | { type: "EVENTS.USER.SETTINGS.TOGGLE_AGENTS_MAY_MERGE" }
  | { type: "EVENTS.USER.SETTINGS.TOGGLE_RULE_ALLOWS" }
  | { type: "EVENTS.USER.SETTINGS.TOGGLE_AWAY_PERMISSION" };

type RunEvent =
  | { type: "EVENTS.RUN.ASK.PERMISSION"; runId: number; tool: string; input: unknown }
  | { type: "EVENTS.RUN.ASK.QUESTION"; runId: number; question: string }
  | { type: "EVENTS.RUN.FINISHED"; runId: number; verdict?: Verdict }
  | { type: "EVENTS.RUN.FAILED"; runId: number; reason?: string }
  | { type: "EVENTS.RUN.LIMIT.REACHED"; runId: number }
  | { type: "EVENTS.RUN.RESUMED"; runId: number };

/** Every request names its caller; CANCEL, RESUME and ANSWER are commands: no RESULT, their effect comes back as the run's own report. */
type ApiRequest =
  | { type: "EVENTS.API.SLOT.REQUEST"; caller: Caller }
  | { type: "EVENTS.API.RUN.START"; caller: Caller; role: Role; state: string; round: number }
  | { type: "EVENTS.API.RUN.CANCEL"; caller: Caller }
  | { type: "EVENTS.API.RUN.RESUME"; caller: Caller; runId: number }
  | { type: "EVENTS.API.RUN.ANSWER"; caller: Caller; runId: number; decision: Decision }
  | { type: "EVENTS.API.MERGE"; caller: Caller }
  | { type: "EVENTS.API.LAND"; caller: Caller };
type ApiReply =
  | { type: "EVENTS.API.READY" }
  | { type: "EVENTS.API.SLOT.REQUEST.RESULT"; granted: true }
  | { type: "EVENTS.API.RUN.START.RESULT"; runId: number }
  | { type: "EVENTS.API.MERGE.RESULT"; ok: boolean; reason?: string }
  | { type: "EVENTS.API.LAND.RESULT"; ok: boolean; reason?: string };

type FactsEvent = { type: "EVENTS.FACTS.UPDATE" } & Partial<Facts>;

type Ask = { kind: "permission" | "question"; tool: string; input: unknown };
type PermissionEvent =
  | ({ type: "EVENTS.PERMISSION.ASK"; caller: Caller; runId: number; role: Role; state: string } & Ask)
  | { type: "EVENTS.PERMISSION.ASK.WITHDRAW"; caller: Caller }
  | { type: "EVENTS.PERMISSION.ASK.RESULT"; decision: Decision; by: string; reason?: string; answer?: string };

type AgentEvent =
  | { type: "EVENTS.AGENT.ASKING"; role: Role; kind: Ask["kind"]; tool: string }
  | { type: "EVENTS.AGENT.ANSWERED"; role: Role; decision: Decision };

/** No runId: the latest run in the right status. */
type SimEvent =
  | { type: "EVENTS.SIM.RUN.ASK_PERMISSION"; runId?: number; tool?: string; input?: unknown }
  | { type: "EVENTS.SIM.RUN.ASK_QUESTION"; runId?: number; question?: string }
  | { type: "EVENTS.SIM.RUN.FINISH"; runId?: number; verdict?: Verdict }
  | { type: "EVENTS.SIM.RUN.FAIL"; runId?: number; reason?: string }
  | { type: "EVENTS.SIM.RUN.HIT_LIMIT"; runId?: number }
  | { type: "EVENTS.SIM.SLOT.FREE" }
  | { type: "EVENTS.SIM.CHECKS.GREEN" }
  | { type: "EVENTS.SIM.PR.MERGED_BY_HAND" }
  | { type: "EVENTS.SIM.DEPENDENCY.ADD" }
  | { type: "EVENTS.SIM.DEPENDENCY.LAND" }
  | { type: "EVENTS.SIM.TOGGLE.STATION_BUSY" }
  | { type: "EVENTS.SIM.TOGGLE.SCRIPT_FAILS" };

type Ev<U, T> = Extract<U, { type: T }>;

// ─── Stable ids (technique 4) ───────────────────────────────────────────────────────────────────────────────────
// Every request carries its caller's systemId and the answer goes to system.get(caller): a live ref (self) would
// not survive a restart or a persisted snapshot, an id does. system.get is one registry per system, so the ids are
// unique: in the app one per issue and per run.
const ISSUE = "issue";
const STATION = "station";
const PERMISSIONS = "permissions";
const AGENT = { executor: "agent:executor", qa: "agent:qa", reviewer: "agent:reviewer" };

const toStation = ({ system }: { system: any }) => system.get(STATION);
const toBroker = ({ system }: { system: any }) => system.get(PERMISSIONS);

/** The simulator's delays, short so the simulation is pleasant. */
const SCRIPT_MS = 600;

// ─── The agent session (§4, §5a.1) ──────────────────────────────────────────────────────────────────────────────
// Invoked per state (technique 6) with input from the state. Its run is a request to the station (technique 3):
// RUN.START with its caller id, then the RESULT's runId — the durable handle, kept — then that run's EVENTS.RUN.*.

type AgentInput = { role: Role; state: string; caller: Caller; round: number };
type Answer = { decision: Decision; by: string; reason?: string; answer?: string };
type SessionContext = AgentInput & { runId: number | null; ask: Ask | null; lastAnswer: Answer | null; verdict: Verdict | null; limitStops: number };
type SessionEvent = Ev<ApiReply, "EVENTS.API.RUN.START.RESULT"> | RunEvent | Ev<PermissionEvent, "EVENTS.PERMISSION.ASK.RESULT">;

const agentSession = setup({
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
      ask: ({ event }) => {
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

// ─── The permission broker (§5a; idea 29 Q5, suggested: one broker per station, idea 17's one permission layer) ─
// A root-level service with systemId "permissions", as in v1; v1's "from" (a live ref) is now "caller" (an id).
// The decision is an ordered chain of guards, first match wins. In the app each guard reads the rules and the grant
// AT THAT MOMENT on the server: the two flags here are the simulator's stand-ins. The asker is never its own decider.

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
type BrokerEvent = Ev<PermissionEvent, "EVENTS.PERMISSION.ASK"> | Ev<PermissionEvent, "EVENTS.PERMISSION.ASK.WITHDRAW"> | UserEvent;

/** A reviewer and QA are read-only (§5a.5). */
const READ_ONLY_ROLES = ["reviewer", "qa"];
const WRITE_TOOLS = ["Edit", "Write", "MultiEdit", "NotebookEdit"];
const writes = (ask: PendingAsk) =>
  WRITE_TOOLS.includes(ask.tool) || (ask.tool === "Bash" && String((ask.input as { command?: string } | undefined)?.command ?? "").includes("git push"));

const permissionBroker = setup({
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
      if (asker) enqueue.sendTo(asker, { type: "EVENTS.PERMISSION.ASK.RESULT", decision: params.decision, by: params.by, reason: params.reason ?? e.reason, answer: e.answer });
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
    "EVENTS.USER.SETTINGS.TOGGLE_RULE_ALLOWS": { actions: assign({ ruleAllows: ({ context }) => !context.ruleAllows }) },
    "EVENTS.USER.SETTINGS.TOGGLE_AWAY_PERMISSION": { actions: assign({ awayPermission: ({ context }) => !context.awayPermission }) },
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
    // A card for the user. EVENTS.USER.* is the user's namespace: the lead may send it too, within its grant.
    waitingOnUser: {
      tags: ["waitingOnUser"],
      on: {
        "EVENTS.USER.PERMISSION.ALLOW_ONCE": { guard: "isPermission", target: "idle", actions: { type: "decide", params: { decision: "allowed", by: "you" } } },
        "EVENTS.USER.PERMISSION.ALLOW_FOR_RUN": { guard: "isPermission", target: "idle", actions: ["addRunRule", { type: "decide", params: { decision: "allowed", by: "you" } }] },
        "EVENTS.USER.PERMISSION.DENY": { target: "idle", actions: { type: "decide", params: { decision: "denied", by: "you" } } },
        "EVENTS.USER.QUESTION.ANSWER": { guard: "isQuestion", target: "idle", actions: { type: "decide", params: { decision: "answered", by: "you" } } },
        "EVENTS.PERMISSION.ASK.WITHDRAW": { guard: "fromPendingAsker", target: "idle", actions: "forget" },
      },
    },
    // The lead decides, within the away grant (it reads the grant itself, each time).
    waitingOnLead: {
      tags: ["waitingOnLead"],
      on: {
        "EVENTS.USER.PERMISSION.ALLOW_ONCE": { guard: "isPermission", target: "idle", actions: { type: "decide", params: { decision: "allowed", by: "lead" } } },
        "EVENTS.USER.PERMISSION.ALLOW_FOR_RUN": { guard: "isPermission", target: "idle", actions: ["addRunRule", { type: "decide", params: { decision: "allowed", by: "lead" } }] },
        "EVENTS.USER.PERMISSION.DENY": { target: "idle", actions: { type: "decide", params: { decision: "denied", by: "lead" } } },
        "EVENTS.USER.QUESTION.ANSWER": { guard: "isQuestion", target: "idle", actions: { type: "decide", params: { decision: "answered", by: "lead" } } },
        "EVENTS.PERMISSION.ASK.WITHDRAW": { guard: "fromPendingAsker", target: "idle", actions: "forget" },
      },
    },
  },
});

// ─── The station (technique 2: one gateway at the root) ─────────────────────────────────────────────────────────
// The only machine that touches the app: it queues and cancels runs, grants run slots, merges, lands, and sends the
// facts. In the app it is jsw holding the token. In the simulator it is THE fake: every way the world can move is
// one of its EVENTS.SIM.* buttons, so swapping this one machine is all the app would change.

type RunStatus = "running" | "asking" | "limitStopped" | "finished" | "failed" | "cancelled";
type StationRun = { runId: number; role: Role; caller: Caller; round: number; status: RunStatus };
type StationContext = {
  /** Who the facts go to (the sync's subscriber). */
  issue: Caller;
  runs: StationRun[];
  nextRunId: number;
  /** No run slot free: slot requests wait in the queue. */
  busy: boolean;
  slotQueue: Caller[];
  scriptFails: boolean;
  /** What the next sync reports. */
  world: Facts;
};
type StationEvent = ApiRequest | SimEvent;

const LIVE: RunStatus[] = ["running", "asking", "limitStopped"];

/** The run a SIM event moves: its runId's, else the latest one in that status. */
const runOf = (context: StationContext, event: { runId?: number }, status: RunStatus) =>
  [...context.runs].reverse().find((run) => run.status === status && (event.runId === undefined || run.runId === event.runId));

const withStatus = (runs: StationRun[], runId: number, status: RunStatus) => runs.map((run) => (run.runId === runId ? { ...run, status } : run));

const station = setup({
  types: {
    input: {} as { issue: Caller },
    context: {} as StationContext,
    events: {} as StationEvent,
  },
  guards: {
    slotFree: ({ context }) => !context.busy,
    someoneWaits: ({ context }) => context.slotQueue.length > 0,
    hasRun: ({ context, event }, params: { status: RunStatus }) => runOf(context, event as { runId?: number }, params.status) !== undefined,
    dependencyPending: ({ context }) => context.world.dependencies.length > 0,
  },
  actions: {
    // Tells the issue the gateway is up (apiSvc's EVENTS.API.READY).
    tellReady: sendTo(({ context, system }) => system.get(context.issue), { type: "EVENTS.API.READY" }),
    grantSlot: enqueueActions(({ event, system, enqueue }) => {
      const caller = system.get((event as Ev<ApiRequest, "EVENTS.API.SLOT.REQUEST">).caller);
      if (caller) enqueue.sendTo(caller, { type: "EVENTS.API.SLOT.REQUEST.RESULT", granted: true });
    }),
    queueSlot: assign({ slotQueue: ({ context, event }) => [...context.slotQueue, (event as Ev<ApiRequest, "EVENTS.API.SLOT.REQUEST">).caller] }),
    grantNextSlot: enqueueActions(({ context, system, enqueue }) => {
      const [next, ...rest] = context.slotQueue;
      enqueue.assign({ slotQueue: rest });
      const caller = system.get(next);
      if (caller) enqueue.sendTo(caller, { type: "EVENTS.API.SLOT.REQUEST.RESULT", granted: true });
    }),
    startRun: enqueueActions(({ context, event, system, enqueue }) => {
      const e = event as Ev<ApiRequest, "EVENTS.API.RUN.START">;
      const runId = context.nextRunId;
      enqueue.assign({ nextRunId: runId + 1, runs: [...context.runs, { runId, role: e.role, caller: e.caller, round: e.round, status: "running" }] });
      const caller = system.get(e.caller);
      if (caller) enqueue.sendTo(caller, { type: "EVENTS.API.RUN.START.RESULT", runId });
    }),
    // By the caller's id: its live run, if it has one. Safe to repeat (§6.1): an ended run stays as it ended.
    cancelRun: assign({
      runs: ({ context, event }) => {
        const caller = (event as Ev<ApiRequest, "EVENTS.API.RUN.CANCEL">).caller;
        return context.runs.map((run) => (run.caller === caller && LIVE.includes(run.status) ? { ...run, status: "cancelled" } : run));
      },
    }),
    answerRun: assign({
      runs: ({ context, event }) => {
        const e = event as Ev<ApiRequest, "EVENTS.API.RUN.ANSWER">;
        return context.runs.map((run) => (run.runId === e.runId && run.status === "asking" ? { ...run, status: "running" } : run));
      },
    }),
    resumeRun: enqueueActions(({ context, event, system, enqueue }) => {
      const e = event as Ev<ApiRequest, "EVENTS.API.RUN.RESUME">;
      const run = context.runs.find((r) => r.runId === e.runId && r.status === "limitStopped");
      if (run === undefined) return;
      enqueue.assign({ runs: withStatus(context.runs, run.runId, "running") });
      const caller = system.get(run.caller);
      if (caller) enqueue.sendTo(caller, { type: "EVENTS.RUN.RESUMED", runId: run.runId });
    }),
    // A script (merge, land): a command and its exit code (§4), answered a moment later. Safe to run twice.
    runScript: enqueueActions(({ context, event, system, enqueue }, params: { reply: string }) => {
      const caller = system.get((event as Ev<ApiRequest, "EVENTS.API.MERGE">).caller);
      const ok = !context.scriptFails;
      if (caller) enqueue.sendTo(caller, { type: params.reply, ok, reason: ok ? undefined : "the script failed" }, { delay: SCRIPT_MS });
    }),
    // A SIM event becomes the run's own report, routed to the run's caller by its id.
    report: enqueueActions(({ context, event, system, enqueue }, params: { status: RunStatus; next: RunStatus; report: RunEvent["type"] }) => {
      const run = runOf(context, event as { runId?: number }, params.status);
      if (run === undefined) return;
      enqueue.assign({ runs: withStatus(context.runs, run.runId, params.next) });
      const caller = system.get(run.caller);
      if (caller) enqueue.sendTo(caller, { ...event, type: params.report, runId: run.runId });
    }),
    setWorld: assign({ world: ({ context }, params: Partial<Facts>) => ({ ...context.world, ...params }) }),
    addDependency: assign({ world: ({ context }) => ({ ...context.world, dependencies: [...context.world.dependencies, "JSW-" + (119 - context.world.dependencies.length)] }) }),
    landDependency: assign({ world: ({ context }) => ({ ...context.world, dependencies: context.world.dependencies.slice(1) }) }),
    // The sync: every update carries all the facts (Q4 (b)).
    sync: enqueueActions(({ context, system, enqueue }) => {
      const issue = system.get(context.issue);
      if (issue) enqueue.sendTo(issue, { type: "EVENTS.FACTS.UPDATE", ...context.world });
    }),
  },
}).createMachine({
  id: "station",
  meta: { mainPath: ["connecting", "ready"] },
  context: ({ input }) => ({
    issue: input.issue,
    runs: [],
    nextRunId: 1,
    busy: false,
    slotQueue: [],
    scriptFails: false,
    world: { checksGreen: false, merged: false, dependencies: [] },
  }),
  initial: "connecting",
  states: {
    // jsw whoami. Instant here (Back replays events from the start, and a delay would drop them). A 401 later (a
    // manager's token expired, a lead handed over) is its "refresh the token or stop" moment: back here to log in
    // again, or a final state the issue reads as waiting on the user. Not simulated.
    connecting: { always: "ready" },
    ready: {
      entry: "tellReady",
      on: {
        "EVENTS.API.SLOT.REQUEST": [{ guard: "slotFree", actions: "grantSlot" }, { actions: "queueSlot" }],
        "EVENTS.API.RUN.START": { actions: "startRun" },
        "EVENTS.API.RUN.CANCEL": { actions: "cancelRun" },
        "EVENTS.API.RUN.ANSWER": { actions: "answerRun" },
        "EVENTS.API.RUN.RESUME": { actions: "resumeRun" },
        "EVENTS.API.MERGE": { actions: { type: "runScript", params: { reply: "EVENTS.API.MERGE.RESULT" } } },
        "EVENTS.API.LAND": { actions: { type: "runScript", params: { reply: "EVENTS.API.LAND.RESULT" } } },
        // The world, as the simulator moves it.
        "EVENTS.SIM.RUN.ASK_PERMISSION": {
          guard: { type: "hasRun", params: { status: "running" } },
          actions: { type: "report", params: { status: "running", next: "asking", report: "EVENTS.RUN.ASK.PERMISSION" } },
        },
        "EVENTS.SIM.RUN.ASK_QUESTION": {
          guard: { type: "hasRun", params: { status: "running" } },
          actions: { type: "report", params: { status: "running", next: "asking", report: "EVENTS.RUN.ASK.QUESTION" } },
        },
        "EVENTS.SIM.RUN.FINISH": {
          guard: { type: "hasRun", params: { status: "running" } },
          actions: { type: "report", params: { status: "running", next: "finished", report: "EVENTS.RUN.FINISHED" } },
        },
        "EVENTS.SIM.RUN.FAIL": {
          guard: { type: "hasRun", params: { status: "running" } },
          actions: { type: "report", params: { status: "running", next: "failed", report: "EVENTS.RUN.FAILED" } },
        },
        "EVENTS.SIM.RUN.HIT_LIMIT": {
          guard: { type: "hasRun", params: { status: "running" } },
          actions: { type: "report", params: { status: "running", next: "limitStopped", report: "EVENTS.RUN.LIMIT.REACHED" } },
        },
        "EVENTS.SIM.SLOT.FREE": { guard: "someoneWaits", actions: "grantNextSlot" },
        "EVENTS.SIM.CHECKS.GREEN": { actions: [{ type: "setWorld", params: { checksGreen: true } }, "sync"] },
        "EVENTS.SIM.PR.MERGED_BY_HAND": { actions: [{ type: "setWorld", params: { merged: true } }, "sync"] },
        "EVENTS.SIM.DEPENDENCY.ADD": { actions: ["addDependency", "sync"] },
        "EVENTS.SIM.DEPENDENCY.LAND": { guard: "dependencyPending", actions: ["landDependency", "sync"] },
        "EVENTS.SIM.TOGGLE.STATION_BUSY": { actions: assign({ busy: ({ context }) => !context.busy }) },
        "EVENTS.SIM.TOGGLE.SCRIPT_FAILS": { actions: assign({ scriptFails: ({ context }) => !context.scriptFails }) },
      },
    },
  },
});

// ─── The issue machine (planner §3.1) ───────────────────────────────────────────────────────────────────────────
// Human steps are states waiting for EVENTS.USER.* (§3.2). Every handoff the user may leave to the agents is a gate.

/** How many times the reviewer may send the work back before the lead is asked (idea 13 Q2: revise by itself, up to N). */
const MAX_REVISIONS = 2;

type IssueContext = {
  qaOn: boolean;
  agentsMayMerge: boolean;
  // The execution setting (idea 13 Q5; idea 29 Q6 asks whether it is one per request or one per step).
  autoStart: boolean;
  facts: Facts;
  revisions: number;
  // Who waits on whom while the main line stays put (§5a.2).
  attention: { role: Role; kind: string; tool: string } | null;
  failedAt: string | null;
};
type IssueEvent = UserEvent | FactsEvent | ApiReply | AgentEvent;

const outputOf = (event: unknown) => (event as { output?: { role: Role; verdict: Verdict | null } }).output;

/** In any running state, facts saying the PR merged win: on to landing (Q4 (b): the world moved without us). */
const worldMerged = () => ({ guard: "factsSayMerged", target: "#issue.landing", actions: "takeFacts" });

/** An agent session invoked in its state (technique 6): its id, its systemId (the caller its run answers), its input from the state. */
const agentIn = (role: Role, state: string) => ({
  id: role,
  systemId: AGENT[role],
  src: "agentSession",
  input: ({ context }: { context: IssueContext }) => ({ role, state, caller: AGENT[role], round: context.revisions + 1 }),
});

export const machine = setup({
  types: {
    context: {} as IssueContext,
    events: {} as IssueEvent,
  },
  actors: { agentSession, permissionBroker, station },
  guards: {
    qaOn: ({ context }) => context.qaOn,
    verdictApproved: ({ event }) => outputOf(event)?.verdict === "approved",
    revisionsLeft: ({ context }) => context.revisions < MAX_REVISIONS,
    // The merge setting and the away grant (§3.2). In the app it reads them on the server, at that moment.
    agentsMayMerge: ({ context }) => context.agentsMayMerge,
    autoStart: ({ context }) => context.autoStart,
    noDependencies: ({ context }) => context.facts.dependencies.length === 0,
    checksGreen: ({ context }) => context.facts.checksGreen,
    factsSayDependenciesLanded: ({ event }) => (event as FactsEvent).dependencies?.length === 0,
    factsSayChecksGreen: ({ event }) => (event as FactsEvent).checksGreen === true,
    factsSayMerged: ({ event }) => (event as FactsEvent).merged === true,
    resultOk: ({ event }) => (event as { ok?: boolean }).ok === true,
    failedLanding: ({ context }) => context.failedAt === "landing",
  },
  actions: {
    // A request to the station, with the issue's own id as its caller.
    askStation: sendTo(toStation, (_, params: { request: ApiRequest["type"] }) => ({ type: params.request, caller: ISSUE })),
    // The run of the state being left, cancelled unless it already ended (its session's done or error is the
    // event leaving the state). By the caller's id: the station knows that caller's live run.
    cancelRun: enqueueActions(({ event, system, enqueue }, params: { caller: Caller }) => {
      if (event.type.startsWith("xstate.done.actor.") || event.type.startsWith("xstate.error.actor.")) return;
      const to = system.get(STATION);
      if (to) enqueue.sendTo(to, { type: "EVENTS.API.RUN.CANCEL", caller: params.caller });
    }),
    takeFacts: assign({
      facts: ({ context, event }) => {
        const e = event as FactsEvent;
        return { checksGreen: e.checksGreen ?? context.facts.checksGreen, merged: e.merged ?? context.facts.merged, dependencies: e.dependencies ?? context.facts.dependencies };
      },
    }),
    // A target-less transition: recorded, no move (§5a.2). The Linear view could badge "executing" from it.
    noteAttention: assign({
      attention: ({ event }) => {
        const e = event as Ev<AgentEvent, "EVENTS.AGENT.ASKING">;
        return { role: e.role, kind: e.kind, tool: e.tool };
      },
    }),
    clearAttention: assign({ attention: null }),
    toggleAutoStart: assign({ autoStart: ({ context }) => !context.autoStart }),
    toggleAgentsMayMerge: assign({ agentsMayMerge: ({ context }) => !context.agentsMayMerge }),
    countRevision: assign({ revisions: ({ context }) => context.revisions + 1 }),
    recordFailure: assign({ failedAt: (_, params: { at: string }) => params.at, attention: null }),
    clearFailure: assign({ failedAt: null, revisions: 0 }),
  },
}).createMachine({
  id: "issue",
  // The success line the Linear view draws; the gates' regions, the merge and the waits hang under it.
  meta: { mainPath: ["connecting", "planned", "approved", "executing", "qa", "reviewing", "merging", "landing", "landed", "done"] },
  context: {
    qaOn: true,
    agentsMayMerge: false,
    autoStart: false,
    facts: { checksGreen: false, merged: false, dependencies: [] },
    revisions: 0,
    attention: null,
    failedAt: null,
  },
  // The two root services live as long as the issue. In the app, one of each per station, every issue's runs
  // reaching them by id (Q5).
  invoke: [
    { id: "station", systemId: STATION, src: "station", input: { issue: ISSUE } },
    { id: "permissions", systemId: PERMISSIONS, src: "permissionBroker" },
  ],
  on: {
    "EVENTS.FACTS.UPDATE": { actions: "takeFacts" },
    "EVENTS.AGENT.ASKING": { actions: "noteAttention" },
    "EVENTS.AGENT.ANSWERED": { actions: "clearAttention" },
    "EVENTS.USER.SETTINGS.TOGGLE_QA": { actions: assign({ qaOn: ({ context }) => !context.qaOn }) },
    "EVENTS.USER.SETTINGS.TOGGLE_AGENTS_MAY_MERGE": { actions: "toggleAgentsMayMerge" },
    "EVENTS.USER.SETTINGS.TOGGLE_AUTO_START": { actions: "toggleAutoStart" },
  },
  initial: "connecting",
  states: {
    // Waiting for the gateway (apiSvc's waiting_for_api): nothing is asked of a station that isn't up.
    connecting: {
      on: { "EVENTS.API.READY": "planned" },
    },
    planned: {
      on: { "EVENTS.USER.APPROVE": "approved" },
    },
    // A gate (technique 5): three prerequisites, each final once its own event arrives; all done → executing. Each
    // region's "checking" is read once on entry; after that only its event moves it.
    approved: {
      type: "parallel",
      onDone: "executing",
      states: {
        // A run slot on the station: granted at once unless it is busy.
        slot: {
          initial: "requesting",
          states: {
            requesting: {
              entry: { type: "askStation", params: { request: "EVENTS.API.SLOT.REQUEST" } },
              on: { "EVENTS.API.SLOT.REQUEST.RESULT": "granted" },
            },
            granted: { type: "final" },
          },
        },
        // The issues this one waits for: none by default, else until the facts say they landed.
        dependencies: {
          initial: "checking",
          states: {
            checking: { always: [{ guard: "noDependencies", target: "landed" }, { target: "waiting" }] },
            waiting: {
              on: { "EVENTS.FACTS.UPDATE": { guard: "factsSayDependenciesLanded", target: "landed", actions: "takeFacts" } },
            },
            landed: { type: "final" },
          },
        },
        // Started by itself when the execution setting is auto (idea 13 Q5, idea 29 Q6), else by EXECUTE (today's
        // Run button, jsw run, the lead). Turning auto on while it waits decides again.
        start: {
          initial: "checking",
          states: {
            checking: { always: [{ guard: "autoStart", target: "started" }, { target: "waiting" }] },
            waiting: {
              on: {
                "EVENTS.USER.EXECUTE": "started",
                "EVENTS.USER.SETTINGS.TOGGLE_AUTO_START": { target: "checking", actions: "toggleAutoStart" },
              },
            },
            started: { type: "final" },
          },
        },
      },
    },
    executing: {
      invoke: {
        ...agentIn("executor", "executing"),
        onDone: [{ guard: "qaOn", target: "qa" }, { target: "reviewing" }],
        // A real failure (not a limit: the session resumes those by itself) waits for the lead.
        onError: { target: "waitingOnLead", actions: { type: "recordFailure", params: { at: "executing" } } },
      },
      exit: { type: "cancelRun", params: { caller: AGENT.executor } },
      on: { "EVENTS.FACTS.UPDATE": worldMerged() },
    },
    qa: {
      invoke: {
        ...agentIn("qa", "qa"),
        onDone: "reviewing",
        onError: { target: "waitingOnLead", actions: { type: "recordFailure", params: { at: "qa" } } },
      },
      exit: { type: "cancelRun", params: { caller: AGENT.qa } },
      on: { "EVENTS.FACTS.UPDATE": worldMerged() },
    },
    reviewing: {
      invoke: {
        ...agentIn("reviewer", "reviewing"),
        onDone: [
          { guard: "verdictApproved", target: "merging" },
          // Changes requested: revise by itself while revisions are left (idea 13 Q2), then the lead.
          { guard: "revisionsLeft", target: "executing", actions: "countRevision" },
          { target: "waitingOnLead" },
        ],
        onError: { target: "waitingOnLead", actions: { type: "recordFailure", params: { at: "reviewing" } } },
      },
      exit: { type: "cancelRun", params: { caller: AGENT.reviewer } },
      on: { "EVENTS.FACTS.UPDATE": worldMerged() },
    },
    merging: {
      initial: "gate",
      on: { "EVENTS.FACTS.UPDATE": worldMerged() },
      states: {
        // A gate (technique 5): the checks green, and the decision to merge.
        gate: {
          type: "parallel",
          onDone: "merge",
          states: {
            checks: {
              initial: "checking",
              states: {
                checking: { always: [{ guard: "checksGreen", target: "green" }, { target: "waiting" }] },
                // This state's own FACTS.UPDATE hides the parent's: the hand merge is repeated first.
                waiting: {
                  on: { "EVENTS.FACTS.UPDATE": [worldMerged(), { guard: "factsSayChecksGreen", target: "green", actions: "takeFacts" }] },
                },
                green: { type: "final" },
              },
            },
            // Who merges: the agents when policy lets them (§3.2), else the user's MERGE. The grant can arrive while
            // it waits: decide again.
            decision: {
              initial: "checking",
              states: {
                checking: { always: [{ guard: "agentsMayMerge", target: "decided" }, { target: "waiting" }] },
                waiting: {
                  on: {
                    "EVENTS.USER.MERGE": "decided",
                    "EVENTS.USER.SETTINGS.TOGGLE_AGENTS_MAY_MERGE": { target: "checking", actions: "toggleAgentsMayMerge" },
                  },
                },
                decided: { type: "final" },
              },
            },
          },
        },
        // The station merges (the landing queue in the app).
        merge: {
          entry: { type: "askStation", params: { request: "EVENTS.API.MERGE" } },
          on: { "EVENTS.API.MERGE.RESULT": [{ guard: "resultOk", target: "#issue.landing" }, { target: "failed" }] },
        },
        // The merge failed: it falls back to the user, as in v1.
        failed: {
          on: { "EVENTS.USER.MERGE": "merge" },
        },
      },
    },
    // The lander (repos.sh land), through the station.
    landing: {
      entry: { type: "askStation", params: { request: "EVENTS.API.LAND" } },
      on: {
        "EVENTS.API.LAND.RESULT": [
          { guard: "resultOk", target: "landed" },
          { target: "waitingOnLead", actions: { type: "recordFailure", params: { at: "landing" } } },
        ],
      },
    },
    landed: {
      on: { "EVENTS.USER.DONE": "done" },
    },
    // A failed run, a failed landing, or the revisions spent: the lead looks. Its retry goes back where it failed
    // for a landing (v1's open point), else to executing.
    waitingOnLead: {
      on: {
        "EVENTS.USER.RETRY": [
          { guard: "failedLanding", target: "landing", actions: "clearFailure" },
          { target: "executing", actions: "clearFailure" },
        ],
      },
    },
    done: { type: "final" },
  },
});

/** What the controls send with an event while their payload field is empty. */
export const payloads = {
  "EVENTS.SIM.RUN.FINISH": { verdict: "approved" },
  "EVENTS.SIM.RUN.FAIL": { reason: "the tests are red" },
  "EVENTS.SIM.RUN.ASK_PERMISSION": { tool: "Bash", input: { command: "git push origin HEAD" } },
  "EVENTS.SIM.RUN.ASK_QUESTION": { question: "Which base branch?" },
  "EVENTS.USER.QUESTION.ANSWER": { answer: "development" },
  "EVENTS.USER.PERMISSION.DENY": { reason: "not now" },
};
`;
