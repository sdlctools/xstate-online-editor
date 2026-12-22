import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createActor, type AnyActorRef, type AnyStateMachine } from "xstate";

import { exampleFiles } from "../../../test/exampleFiles";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import { compileProject, type Compiled } from "../playground/compile";
import type { ProjectFiles } from "../projects/projectFiles";
import { chartFor } from "../runtime-v1/actors";
import { RuntimeSession } from "../runtime-v1/session";
import { SNAPSHOT_STORAGE_KEY } from "./storage";

/** Runtime v2's example project, as it is on disk (`examples/runtime-v2/`). */
const RUNTIME_V2 = exampleFiles("runtime-v2/draft");

const compiled = (files: ProjectFiles): Compiled => {
  const result = compileProject(files);
  if (!result.ok) throw new Error(`expected a machine: ${result.error.message}`);
  return result.value;
};

type Run = { runId: number; role: string; caller: string; round: number; status: string };
type Snap = { value: unknown; status: string; context: Record<string, unknown>; children: Record<string, AnyActorRef | undefined>; hasTag: (tag: string) => boolean };
const snap = (ref: AnyActorRef) => ref.getSnapshot() as Snap;

/** The issue started as the page starts it (its root registered as "issue"), with its station and broker. */
function start() {
  const { machine } = compiled(RUNTIME_V2);
  const issue = createActor(machine, { systemId: "issue" }).start();
  const station = issue.system.get("station") as AnyActorRef;
  const broker = issue.system.get("permissions") as AnyActorRef;
  const child = (id: string) => snap(issue).children[id]!;
  const runs = () => snap(station).context.runs as Run[];
  const sim = (type: string, payload: Record<string, unknown> = {}) => station.send({ type: `EVENTS.SIM.${type}`, ...payload });
  const external = (type: string, payload: Record<string, unknown> = {}) => issue.send({ type: `EVENTS.EXTERNAL.${type}`, ...payload });
  return { issue, station, broker, child, runs, sim, external };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Runtime v2's example project", () => {
  it("compiles through the Playground's compile step, and its chart and its children's charts build", () => {
    const { machine, chart, payloads } = compiled(RUNTIME_V2);
    // A project of files, as on disk, its entry importing the others.
    expect(Object.keys(RUNTIME_V2)).toEqual(["agentSession.ts", "events.ts", "ids.ts", "main.ts", "permissions.ts", "station.ts"]);
    expect(machine.id).toBe("issue");
    expect(Object.keys(machine.root.states)).toEqual(["connecting", "planned", "approved", "executing", "qa", "reviewing", "merging", "landing", "landed", "waitingOnLead", "done"]);
    // The gates are parallel states of finals.
    expect(chart.nodes.find((n) => n.id === "issue.approved")?.kind).toBe("parallel");
    expect(chart.nodes.filter((n) => n.id.startsWith("issue.approved.") && n.region).map((n) => n.key)).toEqual(["dependencies", "start"]);
    expect(chart.nodes.find((n) => n.id === "issue.merging.gate")?.kind).toBe("parallel");
    expect(chart.userEvents).toEqual(expect.arrayContaining(["EVENTS.EXTERNAL.APPROVE", "EVENTS.EXTERNAL.EXECUTE", "EVENTS.EXTERNAL.MERGE", "EVENTS.EXTERNAL.DONE", "EVENTS.EXTERNAL.RETRY", "EVENTS.FACTS.UPDATE"]));
    // The root's two services: the station and the broker (its id unlike its source's).
    const rows = chart.nodes.find((n) => n.id === "issue")?.rows.map((r) => r.text);
    expect(rows).toEqual(expect.arrayContaining(["invoke / station", "invoke / permissionBroker #permissions"]));
    expect(linearModel(chart, { mainPath: mainPathMeta(machine) }).source).toBe("explicit");
    expect(payloads["EVENTS.SIM.RUN.FINISH"]).toEqual({ verdict: "approved" });

    const actors = (machine as unknown as { implementations: { actors: Record<string, unknown> } }).implementations.actors;
    expect(chartFor(actors.agentSession as AnyStateMachine)!.nodes.map((n) => n.key)).toEqual([
      "agentSession",
      "starting",
      "working",
      "asking",
      "expired",
      "limitStopped",
      "resuming",
      "finished",
      "failed",
    ]);
    expect(chartFor(actors.permissionBroker as AnyStateMachine)!.nodes.map((n) => n.key)).toEqual(["permissionBroker", "idle", "deciding", "waitingOnUser", "waitingOnLead"]);
    const station = chartFor(actors.station as AnyStateMachine)!;
    expect(station.nodes.map((n) => n.key)).toEqual(["station", "connecting", "ready"]);
    expect(station.userEvents.filter((type) => type.startsWith("EVENTS.SIM.")).length).toBeGreaterThanOrEqual(10);
  });

  it("runs the issue end to end: the station, the start gate, a run by request, an ask, revisions, the merge gate and the landing", async () => {
    const { issue, station, broker, child, runs, sim, external } = start();
    // The station is up at once (jsw whoami): the issue has left connecting.
    expect(snap(station).value).toBe("ready");
    expect(snap(issue).value).toBe("planned");

    // Approved: no dependencies (met), auto start off — the gate waits on start alone.
    external("APPROVE");
    expect(snap(issue).value).toEqual({ approved: { dependencies: "met", start: "waiting" } });
    external("EXECUTE");
    expect(snap(issue).value).toBe("executing");
    const executor = child("executor");
    expect(issue.system.get("agent:executor")).toBe(executor);
    expect(snap(executor).value).toBe("working");
    expect(snap(executor).context.runId).toBe(1);
    expect(runs()).toEqual([{ runId: 1, role: "executor", caller: "agent:executor", round: 1, status: "running" }]);

    // The run asks: the broker waits on the user, the issue stays in executing and notes who waits.
    sim("RUN.ASK_PERMISSION", { tool: "Bash", input: { command: "npm test" } });
    expect(snap(executor).value).toBe("asking");
    expect(snap(broker).value).toBe("waitingOnUser");
    expect(snap(issue).value).toBe("executing");
    expect(snap(issue).context.attention).toEqual({ role: "executor", kind: "permission", tool: "Bash" });
    expect(runs()[0].status).toBe("asking");
    broker.send({ type: "EVENTS.EXTERNAL.PERMISSION.ALLOW_ONCE" });
    expect(snap(executor).value).toBe("working");
    expect(snap(executor).context.lastAnswer).toMatchObject({ decision: "allowed", by: "you" });
    expect(snap(issue).context.attention).toBeNull();
    // The answer reached the run through the station.
    expect(runs()[0].status).toBe("running");

    // A mechanical stop: the session asks the station to resume, and the issue never sees it.
    sim("RUN.HIT_LIMIT");
    expect(snap(executor).value).toBe("limitStopped");
    await vi.advanceTimersByTimeAsync(2000);
    expect(snap(executor).value).toBe("working");
    expect(runs()[0].status).toBe("running");

    // Finished: on to QA; the finished run was not cancelled on the way out.
    sim("RUN.FINISH");
    expect(snap(issue).value).toBe("qa");
    expect(runs()[0].status).toBe("finished");
    expect(runs()[1]).toMatchObject({ runId: 2, role: "qa", caller: "agent:qa", status: "running" });
    sim("RUN.FINISH");
    expect(snap(issue).value).toBe("reviewing");
    expect(runs()[1].status).toBe("finished");

    // Changes requested: back to executing, a new run for the next round.
    sim("RUN.FINISH", { verdict: "changes" });
    expect(snap(issue).value).toBe("executing");
    expect(snap(issue).context.revisions).toBe(1);
    expect(runs().at(-1)).toMatchObject({ runId: 4, role: "executor", round: 2, status: "running" });
    issue.send({ type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_QA" });
    sim("RUN.FINISH");
    expect(snap(issue).value).toBe("reviewing");

    // Approved: the merge gate waits on the checks, then on the user (agents may not merge).
    sim("RUN.FINISH", { verdict: "approved" });
    expect(snap(issue).value).toEqual({ merging: { gate: { checks: "waiting", decision: "waiting" } } });
    sim("CHECKS.GREEN");
    expect(snap(issue).value).toEqual({ merging: { gate: { checks: "green", decision: "waiting" } } });
    external("MERGE");
    expect(snap(issue).value).toEqual({ merging: "merge" });
    await vi.advanceTimersByTimeAsync(600);
    expect(snap(issue).value).toBe("landing");
    await vi.advanceTimersByTimeAsync(600);
    expect(snap(issue).value).toBe("landed");
    external("DONE");
    expect(snap(issue).value).toBe("done");
    expect(snap(issue).status).toBe("done");
    // No run was ever cancelled.
    expect(runs().map((run) => run.status)).toEqual(["finished", "finished", "finished", "finished", "finished"]);
    issue.stop();
  });

  it("cancels the run of a state left mid-run: the facts win, a hand merge goes straight to landing", () => {
    const { issue, child, runs, sim, external } = start();
    issue.send({ type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AUTO_START" });
    external("APPROVE");
    // Auto start, no dependencies: the gate opens at once.
    expect(snap(issue).value).toBe("executing");
    expect(snap(child("executor")).value).toBe("working");
    sim("PR.MERGED_BY_HAND");
    expect(snap(issue).value).toBe("landing");
    expect(snap(issue).context.facts).toMatchObject({ merged: true });
    expect(runs()).toEqual([expect.objectContaining({ runId: 1, status: "cancelled" })]);
    issue.stop();
  });

  it("goes from merging to landing when the PR is merged by hand, and the agents merge when they may", async () => {
    const { issue, runs, sim, external } = start();
    issue.send({ type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_QA" });
    external("APPROVE");
    external("EXECUTE");
    sim("RUN.FINISH");
    sim("RUN.FINISH");
    expect(snap(issue).value).toEqual({ merging: { gate: { checks: "waiting", decision: "waiting" } } });
    sim("PR.MERGED_BY_HAND");
    expect(snap(issue).value).toBe("landing");
    expect(runs().map((run) => run.status)).toEqual(["finished", "finished"]);
    issue.stop();

    // Agents may merge, the checks already green: the gate opens at once, the station merges.
    const second = start();
    second.issue.send({ type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_QA" });
    second.issue.send({ type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AGENTS_MAY_MERGE" });
    second.sim("CHECKS.GREEN");
    second.external("APPROVE");
    second.external("EXECUTE");
    second.sim("RUN.FINISH");
    // The script fails (the station's outcome is fixed when the request arrives): the merge falls back to the user.
    second.sim("TOGGLE.SCRIPT_FAILS");
    second.sim("RUN.FINISH");
    expect(snap(second.issue).value).toEqual({ merging: "merge" });
    await vi.advanceTimersByTimeAsync(600);
    expect(snap(second.issue).value).toEqual({ merging: "failed" });
    second.sim("TOGGLE.SCRIPT_FAILS");
    second.external("MERGE");
    await vi.advanceTimersByTimeAsync(1200);
    expect(snap(second.issue).value).toBe("landed");
    second.issue.stop();
  });

  it("holds the dependencies until the facts say they landed", () => {
    const { issue, sim, external } = start();
    sim("DEPENDENCY.ADD");
    expect(snap(issue).context.facts).toMatchObject({ dependencies: ["JSW-119"] });
    issue.send({ type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AUTO_START" });
    external("APPROVE");
    expect(snap(issue).value).toEqual({ approved: { dependencies: "waiting", start: "started" } });
    sim("DEPENDENCY.LAND");
    expect(snap(issue).value).toBe("executing");
    issue.stop();
  });

  it("waits for the lead on a failed run or a failed landing, and the retry goes back where it failed", async () => {
    const { issue, child, runs, sim, external } = start();
    issue.send({ type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_QA" });
    issue.send({ type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AGENTS_MAY_MERGE" });
    external("APPROVE");
    external("EXECUTE");
    sim("RUN.FAIL");
    expect(snap(issue).value).toBe("waitingOnLead");
    expect(snap(issue).context.failedAt).toBe("executing");
    expect(runs()[0].status).toBe("failed");
    external("RETRY");
    expect(snap(issue).value).toBe("executing");
    expect(snap(child("executor")).value).toBe("working");

    sim("RUN.FINISH");
    sim("CHECKS.GREEN");
    sim("RUN.FINISH");
    expect(snap(issue).value).toEqual({ merging: "merge" });
    // The merge succeeds; the landing, asked once it did, fails.
    await vi.advanceTimersByTimeAsync(300);
    sim("TOGGLE.SCRIPT_FAILS");
    await vi.advanceTimersByTimeAsync(300);
    expect(snap(issue).value).toBe("landing");
    await vi.advanceTimersByTimeAsync(600);
    expect(snap(issue).value).toBe("waitingOnLead");
    expect(snap(issue).context.failedAt).toBe("landing");
    sim("TOGGLE.SCRIPT_FAILS");
    external("RETRY");
    expect(snap(issue).value).toBe("landing");
    await vi.advanceTimersByTimeAsync(600);
    expect(snap(issue).value).toBe("landed");
    issue.stop();
  });

  it("keeps v1's decision chain: a reviewer may not write, the away box hands the card to the lead, an ask expires", async () => {
    const { issue, broker, child, sim, external } = start();
    issue.send({ type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_QA" });
    external("APPROVE");
    external("EXECUTE");
    // Nobody answers a question: it expires, a denial the run is told about.
    sim("RUN.ASK_QUESTION", { question: "Which base?" });
    expect(snap(broker).value).toBe("waitingOnUser");
    await vi.advanceTimersByTimeAsync(15000);
    expect(snap(child("executor")).value).toBe("working");
    expect(snap(child("executor")).context.lastAnswer).toMatchObject({ decision: "denied", by: "timeout" });
    expect(snap(broker).value).toBe("idle");
    sim("RUN.FINISH");

    broker.send({ type: "EVENTS.EXTERNAL.SETTINGS.TOGGLE_AWAY_PERMISSION" });
    const reviewer = child("reviewer");
    sim("RUN.ASK_PERMISSION", { tool: "Edit", input: { file: "a.ts" } });
    expect(snap(reviewer).context.lastAnswer).toMatchObject({ decision: "denied", by: "role" });
    sim("RUN.ASK_PERMISSION", { tool: "WebFetch", input: {} });
    expect(snap(broker).value).toBe("waitingOnLead");
    broker.send({ type: "EVENTS.EXTERNAL.PERMISSION.ALLOW_FOR_RUN" });
    expect(snap(reviewer).context.lastAnswer).toMatchObject({ decision: "allowed", by: "lead" });
    // Allowed for this run (by its runId): the same tool passes by rule.
    sim("RUN.ASK_PERMISSION", { tool: "WebFetch", input: {} });
    expect(snap(reviewer).context.lastAnswer).toMatchObject({ decision: "allowed", by: "rule" });
    issue.stop();
  });
});

describe("Runtime v2's page data", () => {
  it("runs the draft in Runtime v1's session with its root registered by the machine's id, kept by Back and Reset", () => {
    const { machine } = compiled(RUNTIME_V2);
    const root = RuntimeSession.of(machine, { systemId: machine.id });
    root.start();
    expect(root.snapshot?.value).toBe("planned");
    root.send({ type: "EVENTS.EXTERNAL.APPROVE" });
    root.send({ type: "EVENTS.EXTERNAL.EXECUTE" });
    root.at(["station"]).send({ type: "EVENTS.SIM.RUN.ASK_PERMISSION" });
    expect(root.at(["executor"]).snapshot?.value).toBe("asking");
    const back = root.back();
    root.stop();
    back.start();
    expect(back.snapshot?.value).toBe("executing");
    expect(back.at(["executor"]).snapshot?.value).toBe("working");
    const reset = back.reset();
    back.stop();
    reset.start();
    expect(reset.snapshot?.value).toBe("planned");
    reset.stop();
  });

  it("keeps its own snapshot key, apart from the Playground's and Runtime v1's", () => {
    expect(SNAPSHOT_STORAGE_KEY).toBe("xstate-online-editor.runtime-v2.snapshot");
  });
});
