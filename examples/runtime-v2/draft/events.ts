// ─── Events, by origin (technique 1, main.ts) ───────────────────────────────────────────────────────────────────
// EVENTS.<DOMAIN>.<NOUN>.<VERB>; a reply is its request's name plus ".RESULT". The namespace says where an event
// comes from, so the app checks the sender with ONE guard per namespace, never one per event:
//   EVENTS.EXTERNAL.*    from outside the machine, whoever sends it, a person or a program: the right says who may
//                        (the user, or the lead within its away grant: jsw's rights, read at that moment)
//   EVENTS.RUN.*         a run's own report, routed by the station to the run's caller
//   EVENTS.API.*         requests to the station and its replies: machines only
//   EVENTS.PERMISSION.*  asks to the broker and its answers: machines only
//   EVENTS.AGENT.*       an agent session telling its issue: machines only
//   EVENTS.FACTS.UPDATE  the sync (idea 29 Q4 (b): the facts have the last word)
//   EVENTS.SIM.*         the simulator's fake station only: they stand in for the world
// The types document the shapes (the Playground strips them). They check nothing at run time, so in the app the
// station validates whatever arrives from outside (§5c).

/** A stable id: a systemId. In the app, "issue:JSW-120", "run:617". */
export type Caller = string;
export type Role = "executor" | "qa" | "reviewer";
export type Verdict = "approved" | "changes";
export type Decision = "allowed" | "denied" | "answered";
/** What the sync reads off Jira, git and the PRs; every update carries all of it. */
export type Facts = { checksGreen: boolean; merged: boolean; dependencies: string[] };

export type ExternalEvent =
  | { type: "EVENTS.EXTERNAL.APPROVE" }
  | { type: "EVENTS.EXTERNAL.EXECUTE" }
  | { type: "EVENTS.EXTERNAL.MERGE" }
  | { type: "EVENTS.EXTERNAL.DONE" }
  | { type: "EVENTS.EXTERNAL.RETRY" }
  | { type: "EVENTS.EXTERNAL.PERMISSION.ALLOW_ONCE" }
  | { type: "EVENTS.EXTERNAL.PERMISSION.ALLOW_FOR_RUN" }
  | { type: "EVENTS.EXTERNAL.PERMISSION.DENY"; reason?: string }
  | { type: "EVENTS.EXTERNAL.QUESTION.ANSWER"; answer: string }
  // The settings (idea 13 Q5, idea 29 Q6), and the broker's stand-ins for the standing rules and the away grant.
  | { type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AUTO_START" }
  | { type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_QA" }
  | { type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AGENTS_MAY_MERGE" }
  | { type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_RULE_ALLOWS" }
  | { type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AWAY_PERMISSION" };

export type RunEvent =
  | { type: "EVENTS.RUN.ASK.PERMISSION"; runId: number; tool: string; input: unknown }
  | { type: "EVENTS.RUN.ASK.QUESTION"; runId: number; question: string }
  | { type: "EVENTS.RUN.FINISHED"; runId: number; verdict?: Verdict }
  | { type: "EVENTS.RUN.FAILED"; runId: number; reason?: string }
  | { type: "EVENTS.RUN.LIMIT.REACHED"; runId: number }
  | { type: "EVENTS.RUN.RESUMED"; runId: number };

/** Every request names its caller; CANCEL, RESUME and ANSWER are commands: no RESULT, their effect comes back as the run's own report. */
export type ApiRequest =
  | { type: "EVENTS.API.RUN.START"; caller: Caller; role: Role; state: string; round: number }
  | { type: "EVENTS.API.RUN.CANCEL"; caller: Caller }
  | { type: "EVENTS.API.RUN.RESUME"; caller: Caller; runId: number }
  | { type: "EVENTS.API.RUN.ANSWER"; caller: Caller; runId: number; decision: Decision }
  | { type: "EVENTS.API.MERGE"; caller: Caller }
  | { type: "EVENTS.API.LAND"; caller: Caller };
export type ApiReply =
  | { type: "EVENTS.API.READY" }
  | { type: "EVENTS.API.RUN.START.RESULT"; runId: number }
  | { type: "EVENTS.API.MERGE.RESULT"; ok: boolean; reason?: string }
  | { type: "EVENTS.API.LAND.RESULT"; ok: boolean; reason?: string };

export type FactsEvent = { type: "EVENTS.FACTS.UPDATE" } & Partial<Facts>;

export type Ask = { kind: "permission" | "question"; tool: string; input: unknown };
export type PermissionEvent =
  | ({ type: "EVENTS.PERMISSION.ASK"; caller: Caller; runId: number; role: Role; state: string } & Ask)
  | { type: "EVENTS.PERMISSION.ASK.WITHDRAW"; caller: Caller }
  | { type: "EVENTS.PERMISSION.ASK.RESULT"; decision: Decision; by: string; reason?: string; answer?: string };

export type AgentEvent =
  | { type: "EVENTS.AGENT.ASKING"; role: Role; kind: Ask["kind"]; tool: string }
  | { type: "EVENTS.AGENT.ANSWERED"; role: Role; decision: Decision };

/** No runId: the latest run in the right status. */
export type SimEvent =
  | { type: "EVENTS.SIM.RUN.ASK_PERMISSION"; runId?: number; tool?: string; input?: unknown }
  | { type: "EVENTS.SIM.RUN.ASK_QUESTION"; runId?: number; question?: string }
  | { type: "EVENTS.SIM.RUN.FINISH"; runId?: number; verdict?: Verdict }
  | { type: "EVENTS.SIM.RUN.FAIL"; runId?: number; reason?: string }
  | { type: "EVENTS.SIM.RUN.HIT_LIMIT"; runId?: number }
  | { type: "EVENTS.SIM.CHECKS.GREEN" }
  | { type: "EVENTS.SIM.PR.MERGED_BY_HAND" }
  | { type: "EVENTS.SIM.DEPENDENCY.ADD" }
  | { type: "EVENTS.SIM.DEPENDENCY.LAND" }
  | { type: "EVENTS.SIM.TOGGLE.SCRIPT_FAILS" };

/** The member of the union `U` whose type is `T`. */
export type Ev<U, T> = Extract<U, { type: T }>;
