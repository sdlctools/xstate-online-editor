// ─── Stable ids (technique 4, main.ts) ──────────────────────────────────────────────────────────────────────────
// Every request carries its caller's systemId and the answer goes to system.get(caller): a live ref (self) would
// not survive a restart or a persisted snapshot, an id does. system.get is one registry per system, so the ids are
// unique: in the app one per issue and per run.
export const ISSUE = "issue";
export const STATION = "station";
export const PERMISSIONS = "permissions";
export const AGENT = { executor: "agent:executor", qa: "agent:qa", reviewer: "agent:reviewer" };

export const toStation = ({ system }: { system: any }) => system.get(STATION);
export const toBroker = ({ system }: { system: any }) => system.get(PERMISSIONS);
