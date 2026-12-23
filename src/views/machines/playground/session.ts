/**
 * **A simulation session**: one machine, an optional snapshot it starts from (a restored one), and the events the
 * reader sent — run by an XState actor whose every step is logged (XState's inspection API: each snapshot of the
 * root actor, with the event that made it, timers and invoked actors' results included).
 *
 * A session is replayable by construction: `back()` is a new session given every event sent but the last,
 * `reset()` one with none, `restore(snapshot)` one starting from a saved snapshot. `start()` builds the actor and
 * replays; `stop()` stops it (its timers and children with it), so React's effect owns the actor's life — and a
 * second `start()` (Strict Mode) builds it again rather than reusing a stopped one.
 *
 * For React: `subscribe` / `getVersion` are a `useSyncExternalStore` source that changes on every step of any
 * actor in the session.
 */
import { createActor, type AnyActorRef, type AnyEventObject, type AnyStateMachine, type InspectionEvent, type StateValue } from "xstate";

import { eventText, transitionIdsOf } from "./chartModel";

/** A step of the log: its number, the event (as the chart writes it), the state value after it. */
export type LogEntry = { n: number; event: string; eventType: string; value: StateValue | null; status: string };

/** An invoked or spawned actor of the root: its id, its source's name, its status. */
export type ChildActor = { id: string; src: string; status: string };

/** What a machine snapshot exposes that the panel reads. */
type MachineSnap = {
  status: "active" | "done" | "error" | "stopped";
  value: StateValue;
  context: unknown;
  error?: unknown;
  output?: unknown;
  children: Record<string, AnyActorRef | undefined>;
  can: (event: AnyEventObject) => boolean;
};

export type SessionOptions = {
  /** A persisted snapshot to start from (`actor.getPersistedSnapshot()`). */
  base?: unknown;
  /** Events to replay after starting. */
  sent?: readonly AnyEventObject[];
};

/** The transitions of an inspected microstep, by the chart's ids: `always` ones too, which no snapshot shows. */
export const takenIn = (ev: InspectionEvent): string[] => (ev.type === "@xstate.microstep" ? ev._transitions.flatMap((t) => transitionIdsOf(t as Parameters<typeof transitionIdsOf>[0])) : []);

const NONE_TAKEN: ReadonlySet<string> = new Set();
/** `ids` added to `taken`: the same set when it has them all. */
export const withTaken = (taken: ReadonlySet<string> = NONE_TAKEN, ids: readonly string[]): ReadonlySet<string> =>
  ids.every((id) => taken.has(id)) ? taken : new Set([...taken, ...ids]);

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export class PlaygroundSession {
  readonly machine: AnyStateMachine;
  readonly base: unknown;
  private sent: AnyEventObject[];
  private actor: ReturnType<typeof createActor<AnyStateMachine>> | null = null;
  private log: LogEntry[] = [];
  private took: ReadonlySet<string> = NONE_TAKEN;
  private version = 0;
  private failure: string | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(machine: AnyStateMachine, { base, sent = [] }: SessionOptions = {}) {
    this.machine = machine;
    this.base = base;
    this.sent = [...sent];
  }

  private bump() {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  private inspect = (ev: InspectionEvent) => {
    if (ev.type === "@xstate.microstep" && (ev.actorRef as AnyActorRef).sessionId === ev.rootId) this.took = withTaken(this.took, takenIn(ev));
    if (ev.type !== "@xstate.snapshot") return;
    if (ev.actorRef.sessionId === ev.rootId) {
      const snap = ev.snapshot as Partial<MachineSnap>;
      const restored = ev.event.type === "xstate.init" && this.base !== undefined;
      this.log = [
        ...this.log,
        {
          n: this.log.length + 1,
          event: restored ? "restore" : eventText(ev.event.type),
          eventType: ev.event.type,
          value: snap.value ?? null,
          status: snap.status ?? "active",
        },
      ];
    }
    this.bump();
  };

  /** Build the actor (from `base`, if any), start it and replay the events sent. */
  start() {
    if (this.actor !== null) return;
    this.log = [];
    this.took = NONE_TAKEN;
    this.failure = null;
    try {
      const actor = createActor(this.machine, { ...(this.base !== undefined ? { snapshot: this.base as never } : {}), inspect: this.inspect });
      // An error (an action throwing, a failed restore) becomes the snapshot's `error` status — never unhandled.
      actor.subscribe({ next: () => this.bump(), error: () => this.bump() });
      this.actor = actor;
      actor.start();
      for (const event of this.sent) actor.send(event);
    } catch (error) {
      this.failure = messageOf(error);
      this.actor?.stop();
      this.actor = null;
    }
    this.bump();
  }

  stop() {
    this.actor?.stop();
    this.actor = null;
  }

  /** Send an event (recorded, so `back()` can replay without it). */
  send(event: AnyEventObject) {
    if (this.actor === null) return;
    this.sent.push(event);
    this.actor.send(event);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVersion = () => this.version;

  /** The root actor's snapshot, while started. */
  get snapshot(): MachineSnap | null {
    return this.actor === null ? null : (this.actor.getSnapshot() as MachineSnap);
  }

  /** Why the session could not start (a snapshot this machine can't restore), or `null`. */
  get startError(): string | null {
    return this.failure;
  }

  get entries(): readonly LogEntry[] {
    return this.log;
  }

  /** The transitions taken since it started, by the chart's ids (`transitionIdsOf`): the edges it went along. */
  get taken(): ReadonlySet<string> {
    return this.took;
  }

  /** The actor's context before the last event: a session that doesn't keep it says none (`RuntimeSession` does). */
  get contextBefore(): { context: unknown } | null {
    return null;
  }

  get eventsSent(): readonly AnyEventObject[] {
    return this.sent;
  }

  /** Whether the actor would take `event` now (its guards included). */
  can(event: AnyEventObject): boolean {
    const snap = this.snapshot;
    if (snap === null || snap.status !== "active") return false;
    try {
      return snap.can(event);
    } catch {
      return false;
    }
  }

  /** The snapshot to save: what a backend would store to carry the machine over a restart. */
  persisted(): unknown {
    return this.actor === null ? null : this.actor.getPersistedSnapshot();
  }

  children(): ChildActor[] {
    const snap = this.snapshot;
    if (snap === null) return [];
    return Object.entries(snap.children)
      .filter((entry): entry is [string, AnyActorRef] => entry[1] !== undefined)
      .map(([id, ref]) => ({
        id,
        src: typeof ref.src === "string" ? ref.src : "inline",
        status: (ref.getSnapshot() as { status?: string }).status ?? "active",
      }));
  }

  /** The same session less the last event sent. */
  back(): PlaygroundSession {
    return new PlaygroundSession(this.machine, { base: this.base, sent: this.sent.slice(0, -1) });
  }

  /** The machine from its initial state. */
  reset(): PlaygroundSession {
    return new PlaygroundSession(this.machine);
  }

  /** The machine from a saved snapshot. */
  restore(snapshot: unknown): PlaygroundSession {
    return new PlaygroundSession(this.machine, { base: snapshot });
  }
}

/** The payload field's text → an object to merge into the event, `null` when it isn't one, `{}` when empty. */
export function parsePayload(text: string): Record<string, unknown> | null {
  if (text.trim() === "") return {};
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
