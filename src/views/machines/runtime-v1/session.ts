/**
 * **Runtime v1's simulation session**: the Playground's session (`../playground/session.ts`) widened to the actor
 * tree. One XState actor runs the machine; a session can be seen **from any of its actors** (`at(path)`, the actor
 * picker's choice), and then its state, its context, its log, its children and the events it takes are that actor's,
 * and what is sent goes to it.
 *
 * Every event sent is recorded with the path it went to, so the session stays replayable as the Playground's is:
 * `back()` is a new session given every event but the last (each replayed to the actor then at its path, skipped
 * when none is), `reset()` one with none, `restore(snapshot)` one starting from a saved snapshot. Those three, the
 * persisted snapshot and `startError` are the whole session's, whichever actor it is seen from. The log is kept per
 * actor (XState's inspection API reports every actor's snapshots), so a child's Status tab shows its own steps.
 *
 * What **the last event** changed: every context as it was before it (`contextBefore`). An event is one the reader sent
 * with all it set off, or one that came by itself (a timer, a promise) with the same.
 *
 * A run may start with an input (`input`: Runtime v2's Input tab); Back and Reset keep it.
 *
 * The root may be registered under a `systemId` (Runtime v2 gives its machine's id), so its children can address it
 * by `system.get(id)`; Back, Reset and Restore keep it.
 *
 * It **extends** `PlaygroundSession` only so the tabbed Playground's components (`../playground-tabs/`), typed by
 * that class, take it unchanged; it shares none of its state — every member they read is overridden here.
 */
import { createActor, type AnyActorRef, type AnyEventObject, type AnyStateMachine, type InspectionEvent } from "xstate";

import { eventText } from "../playground/chartModel";
import { PlaygroundSession, takenIn, withTaken, type ChildActor, type LogEntry } from "../playground/session";
import { actorAt, keyOf, machineOf } from "./actors";

/** An event sent, and the path of the actor it was sent to (`[]` the root). */
export type SentEvent = { path: readonly string[]; event: AnyEventObject };

/** What a machine snapshot exposes that the views read (as the Playground's session has it). */
type MachineSnap = NonNullable<PlaygroundSession["snapshot"]>;

const NONE_TAKEN: ReadonlySet<string> = new Set();

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The actor and what it did — one per session, shared by every view of it. */
class Core {
  readonly machine: AnyStateMachine;
  readonly base: unknown;
  readonly sent: SentEvent[];
  readonly systemId: string | undefined;
  /** What the root starts with; none with a `base`, which has started already. */
  readonly input: unknown;
  actor: ReturnType<typeof createActor<AnyStateMachine>> | null = null;
  /** Each actor's log, by its `sessionId`. */
  logs = new Map<string, LogEntry[]>();
  /** The transitions each actor took, by its `sessionId`. */
  taken = new Map<string, ReadonlySet<string>>();
  /** Each actor's context now and before the event it last had one from, by its `sessionId`; `null` before its first. */
  contexts = new Map<string, { turn: number; before: { context: unknown } | null; now: unknown }>();
  /** The events so far, each with all it set off; `inTurn` while one is at work. */
  turn = 0;
  inTurn = false;
  version = 0;
  failure: string | null = null;
  readonly listeners = new Set<() => void>();
  /** The session seen from the root, and from each path it was seen from (`RuntimeSession.at`). */
  root!: RuntimeSession;
  readonly views = new Map<string, RuntimeSession>();

  constructor(machine: AnyStateMachine, base: unknown, sent: readonly SentEvent[], systemId: string | undefined, input: unknown) {
    this.machine = machine;
    this.base = base;
    this.sent = [...sent];
    this.systemId = systemId;
    this.input = input;
  }

  bump() {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  /** One event, and all it sets off at once in every actor. */
  asOneTurn(run: () => void) {
    this.turn += 1;
    this.inTurn = true;
    try {
      run();
    } finally {
      this.inTurn = false;
    }
  }

  inspect = (ev: InspectionEvent) => {
    if (!this.inTurn) {
      // Nobody sent it: a timer, or a promise that ended. What it sets off comes before the next microtask.
      this.turn += 1;
      this.inTurn = true;
      queueMicrotask(() => {
        this.inTurn = false;
      });
    }
    if (ev.type === "@xstate.microstep") {
      const { sessionId } = ev.actorRef as AnyActorRef;
      this.taken.set(sessionId, withTaken(this.taken.get(sessionId), takenIn(ev)));
    }
    if (ev.type !== "@xstate.snapshot") return;
    const snap = ev.snapshot as Partial<MachineSnap>;
    if (snap.value !== undefined) {
      const { sessionId } = ev.actorRef;
      const last = this.contexts.get(sessionId);
      const before = last === undefined ? null : last.turn === this.turn ? last.before : { context: last.now };
      this.contexts.set(sessionId, { turn: this.turn, before, now: snap.context });
    }
    // Machines' snapshots only: a promise's or a callback's has no state to log.
    if (snap.value !== undefined) {
      const log = this.logs.get(ev.actorRef.sessionId) ?? [];
      const restored = ev.actorRef.sessionId === ev.rootId && ev.event.type === "xstate.init" && this.base !== undefined;
      this.logs.set(ev.actorRef.sessionId, [
        ...log,
        { n: log.length + 1, event: restored ? "restore" : eventText(ev.event.type), eventType: ev.event.type, value: snap.value, status: snap.status ?? "active" },
      ]);
    }
    this.bump();
  };

  get rootSnapshot(): MachineSnap | null {
    return this.actor === null ? null : (this.actor.getSnapshot() as MachineSnap);
  }

  /** The live actor at `path`: the root itself for `[]`. */
  refAt(path: readonly string[]): AnyActorRef | null {
    if (path.length === 0) return this.actor;
    return actorAt(this.rootSnapshot, path);
  }

  deliver({ path, event }: SentEvent) {
    this.refAt(path)?.send(event);
  }

  start() {
    if (this.actor !== null) return;
    this.logs = new Map();
    this.taken = new Map();
    this.contexts = new Map();
    this.failure = null;
    try {
      const actor = createActor(this.machine, {
        ...(this.base !== undefined ? { snapshot: this.base as never } : {}),
        ...(this.systemId !== undefined ? { systemId: this.systemId } : {}),
        // A copy: the machine may keep it in its context, and the next start takes it as it was.
        ...(this.input !== undefined ? { input: structuredClone(this.input) as never } : {}),
        inspect: this.inspect,
      });
      // An error (an action throwing, a failed restore) becomes the snapshot's `error` status — never unhandled.
      actor.subscribe({ next: () => this.bump(), error: () => this.bump() });
      this.actor = actor;
      this.asOneTurn(() => actor.start());
      for (const sent of this.sent) this.asOneTurn(() => this.deliver(sent));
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
}

export class RuntimeSession extends PlaygroundSession {
  private readonly core: Core;
  /** The actor this session is seen from: `[]` the root. */
  readonly path: readonly string[];

  private constructor(core: Core, path: readonly string[], machine: AnyStateMachine) {
    super(machine);
    this.core = core;
    this.path = path;
  }

  /**
   * A new session of `machine`, from a saved snapshot (`base`) if given, replaying `sent`, its root registered as
   * `systemId` if given, starting with `input` if given. Seen from the root.
   */
  static of(machine: AnyStateMachine, { base, sent = [], systemId, input }: { base?: unknown; sent?: readonly SentEvent[]; systemId?: string; input?: unknown } = {}): RuntimeSession {
    const core = new Core(machine, base, sent, systemId, input);
    core.root = new RuntimeSession(core, [], machine);
    return core.root;
  }

  /**
   * The same session seen from the actor at `path` (the same actor, the same log), its `machine` that actor's — the
   * root itself when no actor is there now. Reading it later reads whatever actor is at the path then. The same
   * object for the same path and machine, so a screen's memos keep while the actor runs.
   */
  at(path: readonly string[]): RuntimeSession {
    const ref = path.length === 0 ? null : this.core.refAt(path);
    const machine = ref === null ? null : machineOf(ref);
    if (ref === null || machine === null) return this.root();
    const key = keyOf(path);
    const seen = this.core.views.get(key);
    if (seen !== undefined && seen.machine === machine) return seen;
    const view = new RuntimeSession(this.core, path, machine);
    this.core.views.set(key, view);
    return view;
  }


  /** The same session seen from the root. */
  root(): RuntimeSession {
    return this.core.root;
  }

  private get ref(): AnyActorRef | null {
    return this.core.refAt(this.path);
  }

  override start() {
    this.core.start();
  }

  override stop() {
    this.core.stop();
  }

  /** Send an event to this session's actor (recorded with its path, so `back()` can replay without it). */
  override send(event: AnyEventObject) {
    const ref = this.ref;
    if (ref === null) return;
    this.core.sent.push({ path: this.path, event });
    this.core.asOneTurn(() => ref.send(event));
  }

  override subscribe = (listener: () => void) => {
    this.core.listeners.add(listener);
    return () => {
      this.core.listeners.delete(listener);
    };
  };

  override getVersion = () => this.core.version;

  /** This session's actor's snapshot, while it is live (`null` once its state was left). */
  override get snapshot(): MachineSnap | null {
    const ref = this.ref;
    return ref === null ? null : (ref.getSnapshot() as MachineSnap);
  }

  override get startError(): string | null {
    return this.core.failure;
  }

  /** This actor's own log. */
  override get entries(): readonly LogEntry[] {
    const ref = this.ref;
    return ref === null ? [] : (this.core.logs.get(ref.sessionId) ?? []);
  }

  /** The transitions this actor took. */
  override get taken(): ReadonlySet<string> {
    const ref = this.ref;
    return ref === null ? NONE_TAKEN : (this.core.taken.get(ref.sessionId) ?? NONE_TAKEN);
  }

  /** This actor's context before the last event, whichever actor that went to; `null` when it started with it. */
  override get contextBefore(): { context: unknown } | null {
    const ref = this.ref;
    const last = ref === null ? undefined : this.core.contexts.get(ref.sessionId);
    if (last === undefined) return null;
    return last.turn === this.core.turn ? last.before : { context: last.now };
  }

  /** Every event sent in the session, to whichever actor. */
  override get eventsSent(): readonly AnyEventObject[] {
    return this.core.sent.map((sent) => sent.event);
  }

  /** The events sent with the paths they went to. */
  get sentEvents(): readonly SentEvent[] {
    return this.core.sent;
  }

  override can(event: AnyEventObject): boolean {
    const snap = this.snapshot;
    if (snap === null || snap.status !== "active") return false;
    try {
      return snap.can(event);
    } catch {
      return false;
    }
  }

  /** The whole session's persisted snapshot (the root's, its children's inside it). */
  override persisted(): unknown {
    return this.core.actor === null ? null : this.core.actor.getPersistedSnapshot();
  }

  override children(): ChildActor[] {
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

  override back(): RuntimeSession {
    return RuntimeSession.of(this.core.machine, { base: this.core.base, sent: this.core.sent.slice(0, -1), systemId: this.core.systemId, input: this.core.input });
  }

  override reset(): RuntimeSession {
    return RuntimeSession.of(this.core.machine, { systemId: this.core.systemId, input: this.core.input });
  }

  override restore(snapshot: unknown): RuntimeSession {
    return RuntimeSession.of(this.core.machine, { base: snapshot, systemId: this.core.systemId, input: this.core.input });
  }
}
