// Runtime v1: the issue flow as a statechart whose states INVOKE actors (idea 29 Q3: invoke, not entry).
// One machine, two implementation sets (planner §3.2): these fakes in the simulator, real ones in the app.
// Pick an actor in the "Actor" picker to drive it: the agent sessions take the run's outcomes, the broker the answers.
//
// The project's files:
//   main.ts          the issue machine (this file, the entry) and the controls' sample payloads
//   types.ts         the shapes the machines share (a role, an ask, an answer)
//   scripts.ts       the merge and the lander, each a command and its exit code
//   agentSession.ts  an agent's run, invoked by the state it works for
//   permissions.ts   the permission broker's decision chain
import { setup, assign } from "xstate";

import { agentSession } from "./agentSession";
import { permissionBroker } from "./permissions";
import { lander, mergeScript } from "./scripts";
import type { Role } from "./types";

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
        const e = event as unknown as { role: Role; kind: string; tool: string };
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
