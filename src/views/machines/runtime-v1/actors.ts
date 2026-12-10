/**
 * **The actors a session can show**, for Runtime v1's actor picker: the root machine and every live child actor that
 * is itself a state machine (an invoked or spawned `createMachine`), and theirs, depth first, in the order their
 * parents list them. A promise or a callback actor is no machine to chart or drive, so it is left out — its effect
 * shows in its parent's state.
 *
 * An actor is addressed by its **path**: the child ids from the root down (`[]` the root, `["executor"]` the issue's
 * executor). A path outlives the actor it named — a state re-entered invokes a new actor under the same id — so the
 * page keeps the path it picked and reads the actor at it each time; when none is there any more (its state was
 * left), the pick falls back to the root (`pickActor`).
 *
 * Plain functions over snapshots, no React: a child's logic is its machine (`ref.logic`), charted as the root's is
 * (`chartOf`).
 */
import type { AnyActorRef, AnyStateMachine } from "xstate";

import { chartOf, type Chart } from "../playground/chartModel";
import { isMachine } from "../playground/compile";

/** What an actor's snapshot exposes that the picker reads. */
type Snap = { status?: string; children?: Record<string, AnyActorRef | undefined> };

/** An actor the picker lists. */
export type ActorEntry = {
  /** Its path joined (`"/"` the root, `"/executor"`, `"/executor/helper"`): the picker's value. */
  key: string;
  path: readonly string[];
  /** Its id under its parent (the root: its machine's id). */
  id: string;
  /** Its source's name (`agentSession`), or the machine's id for the root and an inline one. */
  src: string;
  /** 0 for the root, 1 for its children… */
  depth: number;
  machine: AnyStateMachine;
};

/** The root's key (not `""`, which a select takes for "none picked"). */
export const ROOT_KEY = "/";

/** A path → its key. Ids are XState's (a writer's own, or `0.issue.state` when none was given): never a slash. */
export const keyOf = (path: readonly string[]) => `/${path.join("/")}`;

/** An actor's machine, when its logic is one. */
export const machineOf = (ref: AnyActorRef): AnyStateMachine | null => {
  const logic = (ref as { logic?: unknown }).logic;
  return isMachine(logic) ? logic : null;
};

const isLive = (ref: AnyActorRef) => (ref.getSnapshot() as Snap | undefined)?.status === "active";

/** The live machine children of a snapshot, in its own order. */
function machineChildren(snapshot: Snap | null | undefined): [string, AnyActorRef, AnyStateMachine][] {
  return Object.entries(snapshot?.children ?? {}).flatMap(([id, ref]) => {
    if (ref === undefined || !isLive(ref)) return [];
    const machine = machineOf(ref);
    return machine === null ? [] : [[id, ref, machine] as [string, AnyActorRef, AnyStateMachine]];
  });
}

/** The root and every live machine actor under it, depth first. */
export function actorsOf(root: AnyStateMachine, snapshot: Snap | null): ActorEntry[] {
  const out: ActorEntry[] = [{ key: ROOT_KEY, path: [], id: root.id, src: root.id, depth: 0, machine: root }];
  const walk = (snap: Snap | null | undefined, path: readonly string[]) => {
    for (const [id, ref, machine] of machineChildren(snap)) {
      const childPath = [...path, id];
      out.push({ key: keyOf(childPath), path: childPath, id, src: typeof ref.src === "string" ? ref.src : machine.id, depth: childPath.length, machine });
      walk(ref.getSnapshot() as Snap, childPath);
    }
  };
  walk(snapshot, []);
  return out;
}

/** The live actor at `path` under the root's snapshot (any logic), or `null` when there is none. */
export function actorAt(snapshot: Snap | null, path: readonly string[]): AnyActorRef | null {
  let snap = snapshot;
  let ref: AnyActorRef | null = null;
  for (const id of path) {
    ref = snap?.children?.[id] ?? null;
    if (ref === null || !isLive(ref)) return null;
    snap = ref.getSnapshot() as Snap;
  }
  return ref;
}

/** The entry the picker shows for `key`: its own while it is listed, else the root (the list's first). */
export const pickActor = (entries: readonly ActorEntry[], key: string): ActorEntry => entries.find((entry) => entry.key === key) ?? entries[0];

const charts = new WeakMap<AnyStateMachine, Chart | null>();

/** A machine's chart, made once per machine; `null` when it can't be read (a target that names no state). */
export function chartFor(machine: AnyStateMachine): Chart | null {
  if (!charts.has(machine)) {
    let chart: Chart | null;
    try {
      chart = chartOf(machine);
    } catch {
      chart = null;
    }
    charts.set(machine, chart);
  }
  return charts.get(machine) ?? null;
}
