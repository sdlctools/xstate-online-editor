// ─── The station (technique 2, main.ts: one gateway at the root) ────────────────────────────────────────────────
// The only machine that touches the app: it queues and cancels runs, merges, lands, and sends the facts. In the app
// it is jsw holding the token. In the simulator it is THE fake: every way the world can move is one of its
// EVENTS.SIM.* buttons, so swapping this one machine is all the app would change.
// The capacity is the backend's (idea 29 Q7): its queue holds a run until a slot is free, and the machine only
// waits. A run waiting for a slot and a running run look the same here; the UI shows "queued" from the run's row.
import { setup, assign, sendTo, enqueueActions } from "xstate";

import type { ApiReply, ApiRequest, Caller, Ev, Facts, Role, RunEvent, SimEvent } from "./events";

/** The simulator's delays, short so the simulation is pleasant. */
const SCRIPT_MS = 600;

type RunStatus = "running" | "asking" | "limitStopped" | "finished" | "failed" | "cancelled";
type StationRun = { runId: number; role: Role; caller: Caller; round: number; status: RunStatus };
type StationContext = {
  /** Who the facts go to (the sync's subscriber). */
  issue: Caller;
  runs: StationRun[];
  nextRunId: number;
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

export const station = setup({
  types: {
    input: {} as { issue: Caller },
    context: {} as StationContext,
    events: {} as StationEvent,
  },
  guards: {
    hasRun: ({ context, event }, params: { status: RunStatus }) => runOf(context, event as { runId?: number }, params.status) !== undefined,
    dependencyPending: ({ context }) => context.world.dependencies.length > 0,
  },
  actions: {
    // Tells the issue the gateway is up (apiSvc's EVENTS.API.READY).
    tellReady: sendTo(({ context, system }) => system.get(context.issue), { type: "EVENTS.API.READY" }),
    startRun: enqueueActions(({ context, event, system, enqueue }) => {
      const e = event as Ev<ApiRequest, "EVENTS.API.RUN.START">;
      const runId = context.nextRunId;
      enqueue.assign({ nextRunId: runId + 1, runs: [...context.runs, { runId, role: e.role, caller: e.caller, round: e.round, status: "running" }] });
      const caller = system.get(e.caller);
      const result: Ev<ApiReply, "EVENTS.API.RUN.START.RESULT"> = { type: "EVENTS.API.RUN.START.RESULT", runId };
      if (caller) enqueue.sendTo(caller, result);
    }),
    // By the caller's id: its live run, if it has one. Safe to repeat (§6.1): an ended run stays as it ended.
    cancelRun: assign({
      runs: ({ context, event }) => {
        const caller = (event as Ev<ApiRequest, "EVENTS.API.RUN.CANCEL">).caller;
        return context.runs.map((run) => (run.caller === caller && LIVE.includes(run.status) ? { ...run, status: "cancelled" as const } : run));
      },
    }),
    answerRun: assign({
      runs: ({ context, event }) => {
        const e = event as Ev<ApiRequest, "EVENTS.API.RUN.ANSWER">;
        return context.runs.map((run) => (run.runId === e.runId && run.status === "asking" ? { ...run, status: "running" as const } : run));
      },
    }),
    resumeRun: enqueueActions(({ context, event, system, enqueue }) => {
      const e = event as Ev<ApiRequest, "EVENTS.API.RUN.RESUME">;
      const run = context.runs.find((r) => r.runId === e.runId && r.status === "limitStopped");
      if (run === undefined) return;
      enqueue.assign({ runs: withStatus(context.runs, run.runId, "running") });
      const caller = system.get(run.caller);
      const resumed: Ev<RunEvent, "EVENTS.RUN.RESUMED"> = { type: "EVENTS.RUN.RESUMED", runId: run.runId };
      if (caller) enqueue.sendTo(caller, resumed);
    }),
    // A script (merge, land): a command and its exit code (§4), answered a moment later. Safe to run twice.
    runScript: enqueueActions(({ context, event, system, enqueue }, params: { reply: string }) => {
      const caller = system.get((event as Ev<ApiRequest, "EVENTS.API.MERGE">).caller);
      const ok = !context.scriptFails;
      const reply = { type: params.reply, ok, reason: ok ? undefined : "the script failed" };
      if (caller) enqueue.sendTo(caller, reply, { delay: SCRIPT_MS });
    }),
    // A SIM event becomes the run's own report, routed to the run's caller by its id.
    report: enqueueActions(({ context, event, system, enqueue }, params: { status: RunStatus; next: RunStatus; report: RunEvent["type"] }) => {
      const run = runOf(context, event as { runId?: number }, params.status);
      if (run === undefined) return;
      enqueue.assign({ runs: withStatus(context.runs, run.runId, params.next) });
      const caller = system.get(run.caller);
      const report = { ...event, type: params.report, runId: run.runId };
      if (caller) enqueue.sendTo(caller, report);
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
        "EVENTS.SIM.CHECKS.GREEN": { actions: [{ type: "setWorld", params: { checksGreen: true } }, "sync"] },
        "EVENTS.SIM.PR.MERGED_BY_HAND": { actions: [{ type: "setWorld", params: { merged: true } }, "sync"] },
        "EVENTS.SIM.DEPENDENCY.ADD": { actions: ["addDependency", "sync"] },
        "EVENTS.SIM.DEPENDENCY.LAND": { guard: "dependencyPending", actions: ["landDependency", "sync"] },
        "EVENTS.SIM.TOGGLE.SCRIPT_FAILS": { actions: assign({ scriptFails: ({ context }) => !context.scriptFails }) },
      },
    },
  },
});
