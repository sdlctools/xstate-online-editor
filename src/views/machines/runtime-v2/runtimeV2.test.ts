import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createActor, type AnyActorRef, type AnyStateMachine } from "xstate";

import i18n from "../../../i18n";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import { compileMachine, type Compiled } from "../playground/compile";
import { EXAMPLE_FOLDERS } from "../playground-tabs/exampleTree";
import { chartFor } from "../runtime-v1/actors";
import { RUNTIME_V1_DRAFT } from "../runtime-v1/draftMachine";
import { RuntimeSession } from "../runtime-v1/session";
import { RUNTIME_V2_DRAFT } from "./draftMachine";
import { runtimeV2ExampleEntries } from "./examples";
import { CODE_STORAGE_KEY, SNAPSHOT_STORAGE_KEY } from "./storage";

const compiled = (code: string): Compiled => {
  const result = compileMachine(code);
  if (!result.ok) throw new Error(`expected a machine: ${result.error.message}`);
  return result.value;
};

type Run = { runId: number; role: string; caller: string; round: number; status: string };
type Snap = { value: unknown; status: string; context: Record<string, unknown>; children: Record<string, AnyActorRef | undefined>; hasTag: (tag: string) => boolean };
const snap = (ref: AnyActorRef) => ref.getSnapshot() as Snap;

/** The issue started as the page starts it (its root registered as "issue"), with its station and broker. */
function start() {
  const { machine } = compiled(RUNTIME_V2_DRAFT);
  const issue = createActor(machine, { systemId: "issue" }).start();
  const station = issue.system.get("station") as AnyActorRef;
  const broker = issue.system.get("permissions") as AnyActorRef;
  const child = (id: string) => snap(issue).children[id]!;
  const runs = () => snap(station).context.runs as Run[];
  const sim = (type: string, payload: Record<string, unknown> = {}) => station.send({ type: `EVENTS.SIM.${type}`, ...payload });
  const user = (type: string, payload: Record<string, unknown> = {}) => issue.send({ type: `EVENTS.USER.${type}`, ...payload });
  return { issue, station, broker, child, runs, sim, user };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Runtime v2's draft machine", () => {
  it("compiles through the Playground's compile step, and its chart and its children's charts build", () => {
    const { machine, source, chart, payloads } = compiled(RUNTIME_V2_DRAFT);
    expect(source).toBe("module");
    expect(machine.id).toBe("issue");
    expect(Object.keys(machine.root.states)).toEqual(["connecting", "planned", "approved", "executing", "qa", "reviewing", "merging", "landing", "landed", "waitingOnLead", "done"]);
    // The gates are parallel states of finals.
    expect(chart.nodes.find((n) => n.id === "issue.approved")?.kind).toBe("parallel");
    expect(chart.nodes.filter((n) => n.id.startsWith("issue.approved.") && n.region).map((n) => n.key)).toEqual(["slot", "dependencies", "start"]);
    expect(chart.nodes.find((n) => n.id === "issue.merging.gate")?.kind).toBe("parallel");
    expect(chart.userEvents).toEqual(expect.arrayContaining(["EVENTS.USER.APPROVE", "EVENTS.USER.EXECUTE", "EVENTS.USER.MERGE", "EVENTS.USER.DONE", "EVENTS.USER.RETRY", "EVENTS.FACTS.UPDATE"]));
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
    const { issue, station, broker, child, runs, sim, user } = start();
    // The station is up at once (jsw whoami): the issue has left connecting.
    expect(snap(station).value).toBe("ready");
    expect(snap(issue).value).toBe("planned");

    // Approved: the slot granted, no dependencies, auto start off — the gate waits on start alone.
    user("APPROVE");
    expect(snap(issue).value).toEqual({ approved: { slot: "granted", dependencies: "landed", start: "waiting" } });
    user("EXECUTE");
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
    broker.send({ type: "EVENTS.USER.PERMISSION.ALLOW_ONCE" });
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
    issue.send({ type: "EVENTS.USER.SETTINGS.TOGGLE_QA" });
    sim("RUN.FINISH");
    expect(snap(issue).value).toBe("reviewing");

    // Approved: the merge gate waits on the checks, then on the user (agents may not merge).
    sim("RUN.FINISH", { verdict: "approved" });
    expect(snap(issue).value).toEqual({ merging: { gate: { checks: "waiting", decision: "waiting" } } });
    sim("CHECKS.GREEN");
    expect(snap(issue).value).toEqual({ merging: { gate: { checks: "green", decision: "waiting" } } });
    user("MERGE");
    expect(snap(issue).value).toEqual({ merging: "merge" });
    await vi.advanceTimersByTimeAsync(600);
    expect(snap(issue).value).toBe("landing");
    await vi.advanceTimersByTimeAsync(600);
    expect(snap(issue).value).toBe("landed");
    user("DONE");
    expect(snap(issue).value).toBe("done");
    expect(snap(issue).status).toBe("done");
    // No run was ever cancelled.
    expect(runs().map((run) => run.status)).toEqual(["finished", "finished", "finished", "finished", "finished"]);
    issue.stop();
  });

  it("cancels the run of a state left mid-run: the facts win, a hand merge goes straight to landing", () => {
    const { issue, child, runs, sim, user } = start();
    issue.send({ type: "EVENTS.USER.SETTINGS.TOGGLE_AUTO_START" });
    user("APPROVE");
    // Auto start: the gate opens as soon as the slot is granted.
    expect(snap(issue).value).toBe("executing");
    expect(snap(child("executor")).value).toBe("working");
    sim("PR.MERGED_BY_HAND");
    expect(snap(issue).value).toBe("landing");
    expect(snap(issue).context.facts).toMatchObject({ merged: true });
    expect(runs()).toEqual([expect.objectContaining({ runId: 1, status: "cancelled" })]);
    issue.stop();
  });

  it("goes from merging to landing when the PR is merged by hand, and the agents merge when they may", async () => {
    const { issue, runs, sim, user } = start();
    issue.send({ type: "EVENTS.USER.SETTINGS.TOGGLE_QA" });
    user("APPROVE");
    user("EXECUTE");
    sim("RUN.FINISH");
    sim("RUN.FINISH");
    expect(snap(issue).value).toEqual({ merging: { gate: { checks: "waiting", decision: "waiting" } } });
    sim("PR.MERGED_BY_HAND");
    expect(snap(issue).value).toBe("landing");
    expect(runs().map((run) => run.status)).toEqual(["finished", "finished"]);
    issue.stop();

    // Agents may merge, the checks already green: the gate opens at once, the station merges.
    const second = start();
    second.issue.send({ type: "EVENTS.USER.SETTINGS.TOGGLE_QA" });
    second.issue.send({ type: "EVENTS.USER.SETTINGS.TOGGLE_AGENTS_MAY_MERGE" });
    second.sim("CHECKS.GREEN");
    second.user("APPROVE");
    second.user("EXECUTE");
    second.sim("RUN.FINISH");
    // The script fails (the station's outcome is fixed when the request arrives): the merge falls back to the user.
    second.sim("TOGGLE.SCRIPT_FAILS");
    second.sim("RUN.FINISH");
    expect(snap(second.issue).value).toEqual({ merging: "merge" });
    await vi.advanceTimersByTimeAsync(600);
    expect(snap(second.issue).value).toEqual({ merging: "failed" });
    second.sim("TOGGLE.SCRIPT_FAILS");
    second.user("MERGE");
    await vi.advanceTimersByTimeAsync(1200);
    expect(snap(second.issue).value).toBe("landed");
    second.issue.stop();
  });

  it("holds the slot while the station is busy, and the dependencies until the facts say they landed", () => {
    const { issue, sim, user } = start();
    sim("TOGGLE.STATION_BUSY");
    sim("DEPENDENCY.ADD");
    expect(snap(issue).context.facts).toMatchObject({ dependencies: ["JSW-119"] });
    issue.send({ type: "EVENTS.USER.SETTINGS.TOGGLE_AUTO_START" });
    user("APPROVE");
    expect(snap(issue).value).toEqual({ approved: { slot: "requesting", dependencies: "waiting", start: "started" } });
    sim("SLOT.FREE");
    expect(snap(issue).value).toEqual({ approved: { slot: "granted", dependencies: "waiting", start: "started" } });
    sim("DEPENDENCY.LAND");
    expect(snap(issue).value).toBe("executing");
    issue.stop();
  });

  it("waits for the lead on a failed run or a failed landing, and the retry goes back where it failed", async () => {
    const { issue, child, runs, sim, user } = start();
    issue.send({ type: "EVENTS.USER.SETTINGS.TOGGLE_QA" });
    issue.send({ type: "EVENTS.USER.SETTINGS.TOGGLE_AGENTS_MAY_MERGE" });
    user("APPROVE");
    user("EXECUTE");
    sim("RUN.FAIL");
    expect(snap(issue).value).toBe("waitingOnLead");
    expect(snap(issue).context.failedAt).toBe("executing");
    expect(runs()[0].status).toBe("failed");
    user("RETRY");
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
    user("RETRY");
    expect(snap(issue).value).toBe("landing");
    await vi.advanceTimersByTimeAsync(600);
    expect(snap(issue).value).toBe("landed");
    issue.stop();
  });

  it("keeps v1's decision chain: a reviewer may not write, the away box hands the card to the lead, an ask expires", async () => {
    const { issue, broker, child, sim, user } = start();
    issue.send({ type: "EVENTS.USER.SETTINGS.TOGGLE_QA" });
    user("APPROVE");
    user("EXECUTE");
    // Nobody answers a question: it expires, a denial the run is told about.
    sim("RUN.ASK_QUESTION", { question: "Which base?" });
    expect(snap(broker).value).toBe("waitingOnUser");
    await vi.advanceTimersByTimeAsync(15000);
    expect(snap(child("executor")).value).toBe("working");
    expect(snap(child("executor")).context.lastAnswer).toMatchObject({ decision: "denied", by: "timeout" });
    expect(snap(broker).value).toBe("idle");
    sim("RUN.FINISH");

    broker.send({ type: "EVENTS.USER.SETTINGS.TOGGLE_AWAY_PERMISSION" });
    const reviewer = child("reviewer");
    sim("RUN.ASK_PERMISSION", { tool: "Edit", input: { file: "a.ts" } });
    expect(snap(reviewer).context.lastAnswer).toMatchObject({ decision: "denied", by: "role" });
    sim("RUN.ASK_PERMISSION", { tool: "WebFetch", input: {} });
    expect(snap(broker).value).toBe("waitingOnLead");
    broker.send({ type: "EVENTS.USER.PERMISSION.ALLOW_FOR_RUN" });
    expect(snap(reviewer).context.lastAnswer).toMatchObject({ decision: "allowed", by: "lead" });
    // Allowed for this run (by its runId): the same tool passes by rule.
    sim("RUN.ASK_PERMISSION", { tool: "WebFetch", input: {} });
    expect(snap(reviewer).context.lastAnswer).toMatchObject({ decision: "allowed", by: "rule" });
    issue.stop();
  });
});

describe("Runtime v2's page data", () => {
  it("runs the draft in Runtime v1's session with its root registered by the machine's id, kept by Back and Reset", () => {
    const { machine } = compiled(RUNTIME_V2_DRAFT);
    const root = RuntimeSession.of(machine, { systemId: machine.id });
    root.start();
    expect(root.snapshot?.value).toBe("planned");
    root.send({ type: "EVENTS.USER.APPROVE" });
    root.send({ type: "EVENTS.USER.EXECUTE" });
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

  it("keeps its own keys, apart from the Playground's and Runtime v1's", () => {
    expect(CODE_STORAGE_KEY).toBe("app.machines.runtime-v2.code");
    expect(SNAPSHOT_STORAGE_KEY).toBe("app.machines.runtime-v2.snapshot");
  });

  it("lists the v2 draft first, in its own folder named in both catalogs, then v1's draft and the other examples", () => {
    const entries = runtimeV2ExampleEntries([]);
    expect(entries.map((e) => [e.id, e.path])).toEqual([
      ["runtime-v2-draft", ["runtimeV2"]],
      ["runtime-v1-draft", ["runtime"]],
      ["starter", ["basics"]],
      ["orchestrator", ["orchestration"]],
    ]);
    expect(entries[0].code).toBe(RUNTIME_V2_DRAFT);
    expect(entries[1].code).toBe(RUNTIME_V1_DRAFT);
    for (const lng of ["en", "he"]) {
      expect(i18n.exists(EXAMPLE_FOLDERS.runtimeV2, { lng })).toBe(true);
      expect(i18n.exists("machines.runtimeV2.examples.draft", { lng })).toBe(true);
    }
  });
});
