// ─── Scripts (planner §4: a command and its exit code → fromPromise) ────────────────────────────────────────────
// In the app each is a real command, safe to run twice (a restart runs it again). Here: a pause, then done or failed.
import { fromPromise } from "xstate";

/** The simulator's delays, short so the simulation is pleasant. */
const SCRIPT_MS = 800;

/** Merging the issue's PRs as an agent would (the user's MERGE otherwise). Fails while the issue says scriptFails. */
export const mergeScript = fromPromise(async ({ input }: { input: { fails: boolean } }) => {
  await new Promise((resolve) => setTimeout(resolve, SCRIPT_MS));
  if (input.fails) throw new Error("merge failed: a check is red");
  return { merged: true };
});

/** The lander (repos.sh land): the members' pointers as one commit, the landing PR merged once green. */
export const lander = fromPromise(async () => {
  await new Promise((resolve) => setTimeout(resolve, SCRIPT_MS));
  return { landed: true };
});
