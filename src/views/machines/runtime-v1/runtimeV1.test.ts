import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createActor, type AnyActorRef, type AnyStateMachine } from "xstate";

import i18n from "../../../i18n";
import { linearModel, mainPathMeta } from "../linear/linearModel";
import { compileMachine, type Compiled } from "../playground/compile";
import { EXAMPLE_FOLDERS } from "../playground-tabs/exampleTree";
import { actorAt, actorsOf, chartFor, keyOf, pickActor, ROOT_KEY } from "./actors";
import { RUNTIME_V1_DRAFT } from "./draftMachine";
import { runtimeExampleEntries } from "./examples";
import { RuntimeSession } from "./session";
import { CODE_STORAGE_KEY, SNAPSHOT_STORAGE_KEY } from "./storage";

const compiled = (code: string): Compiled => {
  const result = compileMachine(code);
  if (!result.ok) throw new Error(`expected a machine: ${result.error.message}`);
  return result.value;
};

type Snap = { value: unknown; status: string; context: Record<string, unknown>; children: Record<string, AnyActorRef | undefined>; hasTag: (tag: string) => boolean };
const snap = (ref: AnyActorRef) => ref.getSnapshot() as Snap;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Runtime v1's draft machine", () => {
  it("compiles through the Playground's compile step, and its chart and its children's charts build", () => {
    const { machine, source, chart, payloads } = compiled(RUNTIME_V1_DRAFT);
    expect(source).toBe("module");
    expect(machine.id).toBe("issue");
    expect(Object.keys(machine.root.states)).toEqual([
      "planned",
      "approved",
      "executing",
      "qa",
      "reviewing",
      "merging",
      "mergingByAgent",
      "waitingForMerge",
      "landing",
      "landed",
      "waitingOnLead",
      "done",
    ]);
    expect(chart.userEvents).toEqual(expect.arrayContaining(["APPROVE", "MERGE", "DONE", "retry", "toggle agents may merge"]));
    // The root's invoke is a row of its box: the broker, under its own id.
    expect(chart.nodes.find((n) => n.id === "issue")?.rows.map((r) => r.text)).toContain("invoke / permissionBroker #permissions");
    expect(linearModel(chart, { mainPath: mainPathMeta(machine) }).source).toBe("explicit");
    expect(payloads["run asks permission"]).toEqual({ tool: "Bash", input: { command: "git push origin HEAD" } });

    // The children's machines are the setup's actors: each charts as a machine.
    const actors = (machine as unknown as { implementations: { actors: Record<string, unknown> } }).implementations.actors;
    const session = chartFor(actors.agentSession as AnyStateMachine)!;
    expect(session.nodes.map((n) => n.key)).toEqual(["agentSession", "working", "asking", "expired", "limitStopped", "resuming", "finished", "failed"]);
    const broker = chartFor(actors.permissionBroker as AnyStateMachine)!;
    expect(broker.nodes.map((n) => n.key)).toEqual(["permissionBroker", "idle", "deciding", "waitingOnUser", "waitingOnLead"]);
  });

  it("runs the issue end to end with a real actor: asks, the decision chain, revisions, the merge and the landing", async () => {
    const { machine } = compiled(RUNTIME_V1_DRAFT);
    const issue = createActor(machine).start();
    const broker = issue.system.get("permissions") as AnyActorRef;
    const child = (id: string) => snap(issue).children[id]!;
    expect(snap(issue).value).toBe("planned");
    expect(snap(broker).value).toBe("idle");

    issue.send({ type: "APPROVE" });
    expect(snap(issue).value).toBe("executing");
    const executor = child("executor");
    expect(snap(executor).value).toBe("working");

    // The executor asks: the issue stays where it is, noting who waits; the broker shows the user a card.
    executor.send({ type: "run asks permission", tool: "Bash", input: { command: "npm test" } });
    expect(snap(issue).value).toBe("executing");
    expect(snap(issue).context.attention).toEqual({ role: "executor", kind: "permission", tool: "Bash" });
    expect(snap(executor).value).toBe("asking");
    expect(snap(executor).hasTag("waitingOnUser")).toBe(true);
    expect(snap(broker).value).toBe("waitingOnUser");

    broker.send({ type: "allow once" });
    expect(snap(executor).value).toBe("working");
    expect(snap(executor).context.lastAnswer).toMatchObject({ decision: "allowed", by: "you" });
    expect(snap(issue).context.attention).toBeNull();
    expect(snap(broker).value).toBe("idle");

    // A standing rule: the next ask is allowed with no card.
    broker.send({ type: "toggle rule allows" });
    executor.send({ type: "run asks permission", tool: "Edit", input: { file: "a.ts" } });
    expect(snap(executor).value).toBe("working");
    expect(snap(executor).context.lastAnswer).toMatchObject({ decision: "allowed", by: "rule" });
    expect(snap(broker).value).toBe("idle");
    broker.send({ type: "toggle rule allows" });

    // A mechanical stop resumes by itself; the issue never sees it.
    executor.send({ type: "run hits limit" });
    expect(snap(executor).value).toBe("limitStopped");
    await vi.advanceTimersByTimeAsync(2600);
    expect(snap(executor).value).toBe("working");
    expect(snap(issue).value).toBe("executing");

    // An ask nobody answers expires: a denial the run is told about, the broker freed.
    executor.send({ type: "run asks question", question: "Which base?" });
    expect(snap(broker).value).toBe("waitingOnUser");
    await vi.advanceTimersByTimeAsync(15000);
    expect(snap(executor).value).toBe("working");
    expect(snap(executor).context.lastAnswer).toMatchObject({ decision: "denied", by: "timeout" });
    expect(snap(broker).value).toBe("idle");
    expect(snap(issue).context.attention).toBeNull();

    // Done: QA is on, then the reviewer.
    executor.send({ type: "run finishes" });
    expect(snap(issue).value).toBe("qa");
    child("qa").send({ type: "run finishes" });
    expect(snap(issue).value).toBe("reviewing");

    // A reviewer asking to write is denied at once, whoever would be asked — the away box too.
    broker.send({ type: "toggle away permission" });
    const reviewer = child("reviewer");
    reviewer.send({ type: "run asks permission", tool: "Edit", input: { file: "a.ts" } });
    expect(snap(reviewer).value).toBe("working");
    expect(snap(reviewer).context.lastAnswer).toMatchObject({ decision: "denied", by: "role" });
    expect(snap(broker).value).toBe("idle");
    // A read the reviewer may do goes to the lead while the away box is in force.
    reviewer.send({ type: "run asks permission", tool: "WebFetch", input: {} });
    expect(snap(broker).value).toBe("waitingOnLead");
    broker.send({ type: "allow for run" });
    expect(snap(reviewer).context.lastAnswer).toMatchObject({ decision: "allowed", by: "lead" });
    // Allowed for the run: the same tool from the same run passes by rule.
    reviewer.send({ type: "run asks permission", tool: "WebFetch", input: {} });
    expect(snap(reviewer).context.lastAnswer).toMatchObject({ decision: "allowed", by: "rule" });
    expect(snap(broker).context.decisions).toHaveLength(6);

    // Changes requested: back to executing while revisions are left, then the lead.
    reviewer.send({ type: "run finishes", verdict: "changes" });
    expect(snap(issue).value).toBe("executing");
    expect(snap(issue).context.revisions).toBe(1);
    child("executor").send({ type: "run finishes" });
    child("qa").send({ type: "run finishes" });
    child("reviewer").send({ type: "run finishes", verdict: "changes" });
    expect(snap(issue).context.revisions).toBe(2);
    child("executor").send({ type: "run finishes" });
    child("qa").send({ type: "run finishes" });
    child("reviewer").send({ type: "run finishes", verdict: "changes" });
    expect(snap(issue).value).toBe("waitingOnLead");

    // The lead's retry: executing again, the count started over; QA off this time.
    issue.send({ type: "retry" });
    issue.send({ type: "toggle qa" });
    expect(snap(issue).value).toBe("executing");
    expect(snap(issue).context.revisions).toBe(0);
    child("executor").send({ type: "run finishes" });
    expect(snap(issue).value).toBe("reviewing");

    // Agents may not merge: it waits for the user's MERGE; the grant arriving while it waits decides again.
    child("reviewer").send({ type: "run finishes", verdict: "approved" });
    expect(snap(issue).value).toBe("waitingForMerge");
    issue.send({ type: "toggle agents may merge" });
    expect(snap(issue).value).toBe("mergingByAgent");
    await vi.advanceTimersByTimeAsync(800);
    expect(snap(issue).value).toBe("landing");
    await vi.advanceTimersByTimeAsync(800);
    expect(snap(issue).value).toBe("landed");
    issue.send({ type: "DONE" });
    expect(snap(issue).value).toBe("done");
    expect(snap(issue).status).toBe("done");
    issue.stop();
  });

  it("merges by itself when agents may, falls back to the user when the script fails, and waits for the lead on a failed run", async () => {
    const { machine } = compiled(RUNTIME_V1_DRAFT);
    const issue = createActor(machine).start();
    const child = (id: string) => snap(issue).children[id]!;
    issue.send({ type: "toggle qa" });
    issue.send({ type: "toggle agents may merge" });
    issue.send({ type: "APPROVE" });

    // A real failure reaches the issue as its invoke's error.
    child("executor").send({ type: "run fails" });
    expect(snap(issue).value).toBe("waitingOnLead");
    expect(snap(issue).context.failedAt).toBe("executing");
    expect(snap(issue).status).toBe("active");
    issue.send({ type: "retry" });

    child("executor").send({ type: "run finishes" });
    child("reviewer").send({ type: "run finishes" });
    expect(snap(issue).value).toBe("mergingByAgent");
    await vi.advanceTimersByTimeAsync(800);
    expect(snap(issue).value).toBe("landing");
    await vi.advanceTimersByTimeAsync(800);
    expect(snap(issue).value).toBe("landed");

    const again = createActor(machine).start();
    again.send({ type: "toggle agents may merge" });
    again.send({ type: "toggle script fails" });
    again.send({ type: "APPROVE" });
    const kid = (id: string) => snap(again).children[id]!;
    kid("executor").send({ type: "run finishes" });
    kid("qa").send({ type: "run finishes" });
    kid("reviewer").send({ type: "run finishes" });
    expect(snap(again).value).toBe("mergingByAgent");
    await vi.advanceTimersByTimeAsync(800);
    expect(snap(again).value).toBe("waitingForMerge");
    again.send({ type: "MERGE" });
    expect(snap(again).value).toBe("landing");
    issue.stop();
    again.stop();
  });
});

describe("the actor picker's model", () => {
  it("lists the root, then every live machine child, depth first; a promise actor is left out", async () => {
    const { machine } = compiled(RUNTIME_V1_DRAFT);
    const issue = createActor(machine).start();
    const list = () => actorsOf(machine, issue.getSnapshot() as never).map((a) => [a.key, a.src, a.depth]);
    expect(list()).toEqual([
      [ROOT_KEY, "issue", 0],
      ["/permissions", "permissionBroker", 1],
    ]);
    issue.send({ type: "APPROVE" });
    expect(list()).toEqual([
      [ROOT_KEY, "issue", 0],
      ["/permissions", "permissionBroker", 1],
      ["/executor", "agentSession", 1],
    ]);
    expect(actorAt(issue.getSnapshot() as never, ["executor"])).toBe((issue.getSnapshot() as Snap).children.executor);
    expect(actorAt(issue.getSnapshot() as never, ["nobody"])).toBeNull();
    expect(actorAt(issue.getSnapshot() as never, [])).toBeNull();

    // The merge script is a promise: not listed while it runs.
    issue.send({ type: "toggle qa" });
    issue.send({ type: "toggle agents may merge" });
    (issue.getSnapshot() as Snap).children.executor!.send({ type: "run finishes" });
    (issue.getSnapshot() as Snap).children.reviewer!.send({ type: "run finishes" });
    expect((issue.getSnapshot() as Snap).value).toBe("mergingByAgent");
    expect(list().map(([key]) => key)).toEqual([ROOT_KEY, "/permissions"]);
    issue.stop();
  });

  it("goes on a nested child's path, and falls back to the root when the picked actor is gone", () => {
    // A tree by hand: root → middle → leaf.
    const { machine } = compiled(`import { setup, createMachine } from "xstate";
const leaf = createMachine({ id: "leaf", initial: "a", states: { a: {} } });
const middle = setup({ actors: { leaf } }).createMachine({ id: "middle", invoke: { id: "deep", src: "leaf" }, initial: "a", states: { a: {} } });
export const machine = setup({ actors: { middle } }).createMachine({ id: "top", initial: "on", states: { on: { invoke: { id: "mid", src: "middle" }, on: { off: "off" } }, off: {} } });`);
    const actor = createActor(machine).start();
    const entries = actorsOf(machine, actor.getSnapshot() as never);
    expect(entries.map((e) => [e.key, e.depth])).toEqual([
      ["/", 0],
      ["/mid", 1],
      ["/mid/deep", 2],
    ]);
    expect(entries[2].machine.id).toBe("leaf");
    expect(pickActor(entries, keyOf(["mid", "deep"])).id).toBe("deep");
    actor.send({ type: "off" });
    const after = actorsOf(machine, actor.getSnapshot() as never);
    expect(after.map((e) => e.key)).toEqual([ROOT_KEY]);
    expect(pickActor(after, "/mid/deep").key).toBe(ROOT_KEY);
    actor.stop();
  });
});

describe("Runtime v1's session", () => {
  it("is seen from a child: its state, its log, its events; what it sends is replayed by Back", () => {
    const { machine } = compiled(RUNTIME_V1_DRAFT);
    const root = RuntimeSession.of(machine);
    root.start();
    root.send({ type: "APPROVE" });
    const executor = root.at(["executor"]);
    expect(executor.machine.id).toBe("agentSession");
    expect(executor.snapshot?.value).toBe("working");
    expect(executor.entries.map((e) => e.event)).toEqual(["init"]);
    expect(executor.can({ type: "run fails" })).toBe(true);
    expect(executor.can({ type: "APPROVE" })).toBe(false);

    executor.send({ type: "run asks permission", tool: "Bash", input: { command: "ls" } });
    expect(executor.snapshot?.value).toBe("asking");
    expect(root.at(["permissions"]).snapshot?.value).toBe("waitingOnUser");
    expect(root.sentEvents.map((s) => [keyOf(s.path), s.event.type])).toEqual([
      ["/", "APPROVE"],
      ["/executor", "run asks permission"],
    ]);
    expect(executor.eventsSent).toHaveLength(2);

    // Back: the same session less the last event, replayed to the actors at their paths.
    const back = executor.back();
    root.stop();
    back.start();
    expect(back.path).toEqual([]);
    expect(back.snapshot?.value).toBe("executing");
    expect(back.at(["executor"]).snapshot?.value).toBe("working");
    expect(back.at(["permissions"]).snapshot?.value).toBe("idle");

    // A path with no actor: the root; the same path, the same view.
    expect(back.at(["reviewer"])).toBe(back);
    expect(back.at(["executor"])).toBe(back.at(["executor"]));
    expect(back.at(["executor"]).root()).toBe(back);
    back.stop();
  });

  it("keeps its own keys, apart from the Playground's", () => {
    expect(CODE_STORAGE_KEY).toBe("app.machines.runtime-v1.code");
    expect(SNAPSHOT_STORAGE_KEY).toBe("app.machines.runtime-v1.snapshot");
  });

  it("lists the draft first, in its own folder named in both catalogs, then the other examples", () => {
    const entries = runtimeExampleEntries([]);
    expect(entries.map((e) => [e.id, e.path])).toEqual([
      ["runtime-v1-draft", ["runtime"]],
      ["starter", ["basics"]],
      ["orchestrator", ["orchestration"]],
    ]);
    expect(entries[0].code).toBe(RUNTIME_V1_DRAFT);
    for (const lng of ["en", "he"]) {
      expect(i18n.exists(EXAMPLE_FOLDERS.runtime, { lng })).toBe(true);
      expect(i18n.exists("machines.runtimeV1.examples.draft", { lng })).toBe(true);
    }
  });
});
