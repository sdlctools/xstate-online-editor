// The shapes the issue, its agent sessions and the permission broker share.

/** The agent roles, each run by an agent session of its own (agentSession.ts). */
export type Role = "executor" | "qa" | "reviewer";
/** What a run asks for while it is paused inside a tool call (§5a): a permission, or a question card. */
export type Ask = { kind: "permission" | "question"; tool: string; input: unknown };
/** The broker's answer, as the session records it. */
export type Answer = { decision: "allowed" | "denied" | "answered"; by: string; reason?: string; answer?: string };
