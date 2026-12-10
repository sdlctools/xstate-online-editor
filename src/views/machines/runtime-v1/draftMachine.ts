/**
 * **Runtime v1's draft machine**: the jira-sdlc issue flow as a statechart whose states *invoke* actors — agent
 * sessions, scripts and a permission broker — written as the module the Playground's compile step takes (TypeScript,
 * `setup(...).createMachine(...)`, only `xstate` imported). It is the page's first example and the one it opens on;
 * the user edits it live, and its comments carry the design's reasons (the planner:
 * `backlog/xstate-agentic-runtime-planner/README.md` §3, §4 and §5a in the workspace).
 *
 * A string, as the Playground's own examples are (`../playground/examples.ts`): it is the editor's text. Its tests
 * (`runtimeV1.test.ts`) compile it and run it with a real actor.
 */
export const RUNTIME_V1_DRAFT = `// Runtime v1: the issue flow as a statechart whose states INVOKE actors (idea 29 Q3: invoke, not entry).
// One machine, two implementation sets (planner §3.2): these fakes in the simulator, real ones in the app.
// Pick an actor in the "Actor" picker to drive it: the agent sessions take the run's outcomes, the broker the answers.
import { setup, assign, sendTo, sendParent, enqueueActions, fromPromise } from "xstate";

/** The simulator's delays, short so the simulation is pleasant. */
const SCRIPT_MS = 800;

// ─── Scripts (planner §4: a command and its exit code → fromPromise) ────────────────────────────────────────────
// In the app each is a real command, safe to run twice (a restart runs it again). Here: a pause, then done or failed.

/** Merging the issue's PRs as an agent would (the user's MERGE otherwise). Fails while the issue says scriptFails. */
const mergeScript = fromPromise(async ({ input }: { input: { fails: boolean } }) => {
  await new Promise((resolve) => setTimeout(resolve, SCRIPT_MS));
  if (input.fails) throw new Error("merge failed: a check is red");
  return { merged: true };
});

/** The lander (repos.sh land): the members' pointers as one commit, the landing PR merged once green. */
const lander = fromPromise(async () => {
  await new Promise((resolve) => setTimeout(resolve, SCRIPT_MS));
  return { landed: true };
});

// ─── The agent session (planner §4: Claude Code with a skill, a profile and a worktree) ─────────────────────────
// A small machine of its own (§5a.1): its states are its run row's. Simulated: the user sends the run's outcomes
// by picking this actor in the picker ("run finishes", "run fails", "run hits limit", "run asks permission", …).

type Role = "executor" | "qa" | "reviewer";
type Ask = { kind: "permission" | "question"; tool: string; input: unknown };
type Answer = { decision: "allowed" | "denied" | "answered"; by: string; reason?: string; answer?: string };
type SessionContext = { role: Role; state: string; ask: Ask | null; lastAnswer: Answer | null; verdict: "approved" | "changes" | null; limitStops: number };

const agentSession = setup({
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

// ─── The permission broker (§5a; idea 29 Q5, suggested: one broker per station, idea 17's one permission layer) ─
// Invoked at the issue's root with systemId "permissions", so every run's asks reach it by id. The decision is an
// ordered chain of guards, first match wins. In the app each guard reads the rules and the grant AT THAT MOMENT on
// the server, never a copy in context: the flags here (ruleAllows, awayPermission) are the simulator's stand-ins.
// The asker can never be its own decider: the chain lives here, not in the session.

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

const permissionBroker = setup({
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
      if (ask.from) enqueue.sendTo(ask.from, { type: REPLY[params.decision], by: params.by, reason: params.reason ?? e.reason, answer: e.answer });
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

// ─── The issue machine (planner §3.1) ───────────────────────────────────────────────────────────────────────────
// Human steps are states waiting for the user's event (APPROVE, MERGE, DONE), not actors (§3.2).

/** How many times the reviewer may send the work back before the lead is asked (idea 13 Q2: revise by itself, up to N). */
const MAX_REVISIONS = 2;

type IssueContext = {
  qaOn: boolean;
  agentsMayMerge: boolean;
  scriptFails: boolean;
  revisions: number;
  // Who waits on whom while the main line stays put (§5a.2): set by the session's AGENT.ASKING, cleared on its answer.
  attention: { role: Role; kind: string; tool: string } | null;
  failedAt: string | null;
};

const outputOf = (event: unknown) => (event as { output?: { role: Role; verdict: "approved" | "changes" | null } }).output;

export const machine = setup({
  types: {
    context: {} as IssueContext,
  },
  actors: { agentSession, permissionBroker, mergeScript, lander },
  guards: {
    // Whether the project runs QA (a project setting in the app).
    qaOn: ({ context }) => context.qaOn,
    verdictApproved: ({ event }) => outputOf(event)?.verdict === "approved",
    revisionsLeft: ({ context }) => context.revisions < MAX_REVISIONS,
    // The merge setting and the away grant (§3.2). In the app it reads them on the server, at that moment.
    agentsMayMerge: ({ context }) => context.agentsMayMerge,
  },
  actions: {
    // A target-less transition: recorded, no move (§5a.2). The Linear view could badge "executing" from it.
    noteAttention: assign({
      attention: ({ event }) => {
        const e = event as { role: Role; kind: string; tool: string };
        return { role: e.role, kind: e.kind, tool: e.tool };
      },
    }),
    clearAttention: assign({ attention: null }),
    countRevision: assign({ revisions: ({ context }) => context.revisions + 1 }),
    recordFailure: assign({ failedAt: (_, params: { at: string }) => params.at, attention: null }),
    // The lead's retry starts the count over.
    clearFailure: assign({ failedAt: null, revisions: 0 }),
  },
}).createMachine({
  id: "issue",
  // The success line the Linear view draws; QA, the agent's merge and the waits hang under it.
  meta: { mainPath: ["planned", "approved", "executing", "qa", "reviewing", "merging", "waitingForMerge", "landing", "landed", "done"] },
  context: { qaOn: true, agentsMayMerge: false, scriptFails: false, revisions: 0, attention: null, failedAt: null },
  // The broker lives as long as the issue (in the app: one per station, every issue's runs asking it — Q5).
  invoke: { id: "permissions", systemId: "permissions", src: "permissionBroker" },
  on: {
    "AGENT.ASKING": { actions: "noteAttention" },
    "AGENT.ANSWERED": { actions: "clearAttention" },
    // The simulator's switches for the project's settings.
    "toggle qa": { actions: assign({ qaOn: ({ context }) => !context.qaOn }) },
    "toggle agents may merge": { actions: assign({ agentsMayMerge: ({ context }) => !context.agentsMayMerge }) },
    "toggle script fails": { actions: assign({ scriptFails: ({ context }) => !context.scriptFails }) },
  },
  initial: "planned",
  states: {
    planned: {
      on: { APPROVE: "approved" },
    },
    // A moment, not a wait: in the app the executor's run is queued here, once per entry (an idempotency key of
    // machine + state + attempt, planner §6).
    approved: {
      always: "executing",
    },
    executing: {
      // Invoked, so the run lives as long as the state (§3.2): leaving it cancels the run.
      invoke: {
        id: "executor",
        src: "agentSession",
        input: { role: "executor", state: "executing" },
        onDone: [{ guard: "qaOn", target: "qa" }, { target: "reviewing" }],
        // A real failure (not a limit: the session resumes those by itself) waits for the lead.
        onError: { target: "waitingOnLead", actions: { type: "recordFailure", params: { at: "executing" } } },
      },
    },
    qa: {
      invoke: {
        id: "qa",
        src: "agentSession",
        input: { role: "qa", state: "qa" },
        onDone: "reviewing",
        onError: { target: "waitingOnLead", actions: { type: "recordFailure", params: { at: "qa" } } },
      },
    },
    reviewing: {
      invoke: {
        id: "reviewer",
        src: "agentSession",
        input: { role: "reviewer", state: "reviewing" },
        onDone: [
          { guard: "verdictApproved", target: "merging" },
          // Changes requested: revise by itself while revisions are left (idea 13 Q2), then the lead.
          { guard: "revisionsLeft", target: "executing", actions: "countRevision" },
          { target: "waitingOnLead" },
        ],
        onError: { target: "waitingOnLead", actions: { type: "recordFailure", params: { at: "reviewing" } } },
      },
    },
    // Who merges: the agents when policy lets them (§3.2), else the user.
    merging: {
      always: [{ guard: "agentsMayMerge", target: "mergingByAgent" }, { target: "waitingForMerge" }],
    },
    mergingByAgent: {
      invoke: {
        src: "mergeScript",
        input: ({ context }) => ({ fails: context.scriptFails }),
        onDone: "landing",
        // The script failed: the merge falls back to the user.
        onError: "waitingForMerge",
      },
    },
    waitingForMerge: {
      on: {
        MERGE: "landing",
        // The grant can arrive while it waits: decide again.
        "toggle agents may merge": { target: "merging", actions: assign({ agentsMayMerge: ({ context }) => !context.agentsMayMerge }) },
      },
    },
    landing: {
      invoke: {
        src: "lander",
        onDone: "landed",
        onError: { target: "waitingOnLead", actions: { type: "recordFailure", params: { at: "landing" } } },
      },
    },
    landed: {
      on: { DONE: "done" },
    },
    // A failed run, or the revisions spent: the lead looks. Its retry goes back to executing for now; it should go
    // back where it failed (failedAt).
    waitingOnLead: {
      on: { retry: { target: "executing", actions: "clearFailure" } },
    },
    done: { type: "final" },
  },
});

/** What the controls send with an event while their payload field is empty. */
export const payloads = {
  "run finishes": { verdict: "approved" },
  "run asks permission": { tool: "Bash", input: { command: "git push origin HEAD" } },
  "run asks question": { question: "Which base branch?" },
  answer: { answer: "development" },
  deny: { reason: "not now" },
};
`;
