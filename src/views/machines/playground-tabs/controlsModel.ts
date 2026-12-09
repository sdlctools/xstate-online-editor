import { parsePayload, type PlaygroundSession } from "../playground/session";
import type { StatusWord } from "./status";

/** What the controls work on: the page's session, the events its active states take, and the payload being typed. */
export type ControlsInput = {
  session: PlaygroundSession | null;
  /** The events the active states take, in order. */
  events: readonly string[];
  /** The module's sample payload per event type. */
  payloads: Record<string, Record<string, unknown>>;
  payloadText: string;
  onPayloadText: (text: string) => void;
  /** Back and Reset hand over a new session. */
  onReplace: (next: PlaygroundSession) => void;
};

/**
 * What the controls show, read off their input: the actor's status word, the typed payload (`null` when it isn't a
 * JSON object), an event as it would be sent — the typed payload merged in, or the module's sample while nothing is
 * typed — and the events the actor would take now (`snapshot.can`).
 */
export function controlsOf({ session, events, payloads, payloadText }: ControlsInput) {
  const snapshot = session?.snapshot ?? null;
  const status: StatusWord = snapshot?.status ?? "stopped";
  const payload = parsePayload(payloadText);
  const eventOf = (type: string) => ({ type, ...(payloadText.trim() === "" ? (payloads[type] ?? {}) : (payload ?? {})) });
  const available = session === null ? [] : events.filter((type) => session.can(eventOf(type)));
  return { snapshot, status, payload, eventOf, available };
}
