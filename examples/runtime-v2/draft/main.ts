// Runtime v2: Runtime v1's issue flow, reworked with the techniques of the user's own XState code (planner §5c).
// Kept from v1 (§3, §5a, §5b): the main line, the revisions, waitingOnLead, the agent session's working / asking /
// limitStopped / resuming, and the permission broker's decision chain.
// To move the world, pick "station" in the Actor picker: every EVENTS.SIM.* button is there.
//
// The project's files:
//   main.ts          the issue machine (this file, the entry) and the controls' sample payloads
//   events.ts        the events, typed by origin (technique 1)
//   ids.ts           the stable ids every request is addressed by (technique 4)
//   station.ts       the one gateway, and the simulator's world (techniques 2 and 3)
//   agentSession.ts  an agent's run, invoked per state (technique 6)
//   permissions.ts   the permission broker's decision chain
//
// The techniques taken, each for a reason of this design:
// 1. Namespaced events typed by origin: the namespace says where an event comes from.
// 2. One gateway at the root, "station": the one seam between the machines and the app, so the simulator swaps ONE
//    machine for the world instead of a fake per actor.
// 3. A run is a request to the gateway, not an invoked promise: the run lives on the server (its row, its runId),
//    not in a state's lifetime, which is what a restart needs (§6.1).
// 4. Addressing by stable ids (systemId strings), never live refs (self): an id survives a restart and a persisted
//    snapshot, a ref does not.
// 5. Gates as a parallel state of finals: each prerequisite waits for its own event, so nothing hangs on an "always"
//    guard nobody re-checks (§5b), and the chart shows which prerequisite holds the gate.
// 6. Feature machines invoked per state, with input from the state (the agent sessions).
// Left out on purpose: a console.log on every state's entry and exit (§5c.7: the audit trail is ONE inspect hook),
// createActorContext per machine (React plumbing), parent_ref in a child's input (a live ref again).
import { setup, assign, sendTo, enqueueActions } from "xstate";

import { agentSession } from "./agentSession";
import type { AgentEvent, ApiReply, ApiRequest, Caller, Ev, Facts, FactsEvent, Role, ExternalEvent, Verdict } from "./events";
import { AGENT, ISSUE, PERMISSIONS, STATION, toStation } from "./ids";
import { permissionBroker } from "./permissions";
import { station } from "./station";

// ─── The issue machine (planner §3.1) ───────────────────────────────────────────────────────────────────────────
// Human steps are states waiting for an event from outside, EVENTS.EXTERNAL.* (§3.2). Every handoff the user may
// leave to the agents is a gate.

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
type IssueEvent = ExternalEvent | FactsEvent | ApiReply | AgentEvent;

const outputOf = (event: unknown) => (event as { output?: { role: Role; verdict: Verdict | null } }).output;

/** In any running state, facts saying the PR merged win: on to landing (Q4 (b): the world moved without us). */
const worldMerged = () => ({ guard: "factsSayMerged", target: "#issue.landing", actions: "takeFacts" }) as const;

/** An agent session invoked in its state (technique 6): its id, its systemId (the caller its run answers), its input from the state. */
const agentIn = (role: Role, state: string) =>
  ({
    id: role,
    systemId: AGENT[role],
    src: "agentSession",
    input: ({ context }: { context: IssueContext }) => ({ role, state, caller: AGENT[role], round: context.revisions + 1 }),
  }) as const;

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
      const cancel: Ev<ApiRequest, "EVENTS.API.RUN.CANCEL"> = { type: "EVENTS.API.RUN.CANCEL", caller: params.caller };
      if (to) enqueue.sendTo(to, cancel);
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
    "EVENTS.EXTERNAL.SETTINGS.TOGGLE_QA": { actions: assign({ qaOn: ({ context }) => !context.qaOn }) },
    "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AGENTS_MAY_MERGE": { actions: "toggleAgentsMayMerge" },
    "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AUTO_START": { actions: "toggleAutoStart" },
  },
  initial: "connecting",
  states: {
    // Waiting for the gateway (apiSvc's waiting_for_api): nothing is asked of a station that isn't up.
    connecting: {
      on: { "EVENTS.API.READY": "planned" },
    },
    planned: {
      on: { "EVENTS.EXTERNAL.APPROVE": "approved" },
    },
    // A gate (technique 5): two prerequisites, each final once its own event arrives; all done → executing. Each
    // region's "checking" is read once on entry; after that only its event moves it.
    // No run slot here: the capacity is the backend's (idea 29 Q7). Its queue holds a run until a slot is free, and
    // the agent session only waits for RUN.START's RESULT; the UI shows "queued" from the run's row, not a state.
    approved: {
      type: "parallel",
      onDone: "executing",
      states: {
        // The issues this one waits for: none by default, else until the facts say they landed (then: met).
        dependencies: {
          initial: "checking",
          states: {
            checking: { always: [{ guard: "noDependencies", target: "met" }, { target: "waiting" }] },
            waiting: {
              on: { "EVENTS.FACTS.UPDATE": { guard: "factsSayDependenciesLanded", target: "met", actions: "takeFacts" } },
            },
            met: { type: "final" },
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
                "EVENTS.EXTERNAL.EXECUTE": "started",
                "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AUTO_START": { target: "checking", actions: "toggleAutoStart" },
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
                    "EVENTS.EXTERNAL.MERGE": "decided",
                    "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AGENTS_MAY_MERGE": { target: "checking", actions: "toggleAgentsMayMerge" },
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
          on: { "EVENTS.EXTERNAL.MERGE": "merge" },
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
      on: { "EVENTS.EXTERNAL.DONE": "done" },
    },
    // A failed run, a failed landing, or the revisions spent: the lead looks. Its retry goes back where it failed
    // for a landing (v1's open point), else to executing.
    waitingOnLead: {
      on: {
        "EVENTS.EXTERNAL.RETRY": [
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
  "EVENTS.EXTERNAL.QUESTION.ANSWER": { answer: "development" },
  "EVENTS.EXTERNAL.PERMISSION.DENY": { reason: "not now" },
};
