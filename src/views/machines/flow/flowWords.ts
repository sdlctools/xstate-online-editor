/**
 * **The Flow view's words for a transition**: its own `description` as the writer said it, else a readable form of its
 * event and guard — "approved", not `xstate.done.actor.card IF approved`. Two steps, so the model stays plain data and
 * no word of the app's own is written here: `wordsOf` reads a transition into a small structure, `say` puts it into the
 * reader's language (`machines.flow.words`).
 *
 * The readable form:
 * - an event's name as words: its namespace dropped (`EVENTS.EXTERNAL.APPROVE` → "approve"), camel case and
 *   punctuation opened up; a name that already has a space is left as written;
 * - a guard's name the same way, with its parameters (`failedAt({ state: "searching" })` → "failed at searching");
 *   an inline guard is said as "a condition holds";
 * - a result or an automatic move with a guard is its guard alone ("approved"), the last of a guarded list
 *   "otherwise"; an event a person or a program sends keeps its name first ("next, if some condition").
 */
import type { TFunction } from "i18next";

import type { ChartTransition } from "../playground/chartModel";
import { delayText } from "../playground/chartModel";
import { namespaceOf } from "../runtime-v2/eventGroups";

type EventWords =
  | { is: "event"; name: string }
  | { is: "anyOf"; name: string }
  | { is: "any" }
  | { is: "done" | "failed" | "update"; who?: string }
  | { is: "after"; delay: string }
  | { is: "always" };

type GuardWords = { is: "if"; name: string } | { is: "inline" } | { is: "not"; of: GuardWords } | { is: "and" | "or"; of: GuardWords[] };

export type Words = { said: string } | { event: EventWords; guard?: GuardWords; otherwise?: true };

/** `takeFindings`, `take_findings`, `EVENTS.TAKE.FINDINGS`' tail → "take findings"; a name with a space, as written. */
export function plainName(name: string): string {
  if (/\s/.test(name.trim())) return name.trim();
  const words = name
    .replace(/[._:/-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .trim()
    .toLowerCase();
  return words === "" ? name : words;
}

/** An event's name without the namespace that says where it comes from. */
const withoutNamespace = (type: string) => {
  const namespace = namespaceOf(type);
  return namespace !== null && type.length > namespace.length + 1 ? type.slice(namespace.length + 1) : type;
};

function eventWords({ eventType, kind, delay }: ChartTransition, who: string | undefined): EventWords {
  const named = who === undefined ? {} : { who: plainName(who) };
  if (kind === "always") return { is: "always" };
  if (kind === "after") return { is: "after", delay: delay === "inline" || delay === undefined ? "" : /^\d+$/.test(String(delay)) ? delayText(delay) : plainName(String(delay)) };
  if (kind === "done") return { is: "done", ...named };
  if (kind === "error") return { is: "failed", ...named };
  if (eventType.startsWith("xstate.snapshot.")) return { is: "update", ...named };
  if (eventType === "*") return { is: "any" };
  if (eventType.endsWith(".*")) return { is: "anyOf", name: plainName(withoutNamespace(eventType.slice(0, -2))) };
  return { is: "event", name: plainName(withoutNamespace(eventType)) };
}

const paramWords = (params: unknown): string =>
  typeof params === "object" && params !== null
    ? Object.values(params)
        .filter((v) => typeof v === "string" || typeof v === "number" || typeof v === "boolean")
        .map((v) => ` ${v}`)
        .join("")
    : "";

function guardWords(guard: unknown): GuardWords {
  if (typeof guard === "string") return { is: "if", name: plainName(guard) };
  if (typeof guard === "function") {
    // XState's own and / or / not hold the guards they are made of.
    const parts = (guard as { guards?: unknown }).guards;
    if (Array.isArray(parts) && parts.length > 0) {
      if (guard.name === "not") return { is: "not", of: guardWords(parts[0]) };
      if (guard.name === "and" || guard.name === "or") return { is: guard.name, of: parts.map(guardWords) };
    }
    return guard.name && guard.name !== "guard" ? { is: "if", name: plainName(guard.name) } : { is: "inline" };
  }
  if (typeof guard === "object" && guard !== null && typeof (guard as { type?: unknown }).type === "string") {
    const { type, params } = guard as { type: string; params?: unknown };
    return { is: "if", name: `${plainName(type)}${paramWords(params)}` };
  }
  return { is: "inline" };
}

/** A transition's words. `who`: the actor whose result it is, given when its state starts more than one. */
export function wordsOf(transition: ChartTransition, who?: string): Words {
  if (transition.description !== undefined) return { said: transition.description };
  return {
    event: eventWords(transition, who),
    ...(transition.guard !== undefined ? { guard: guardWords(transition.guard) } : {}),
    ...(transition.otherwise ? { otherwise: true as const } : {}),
  };
}

/** The same words, the same key. */
export const wordsKey = (words: Words): string => JSON.stringify(words);

function sayGuard(guard: GuardWords, t: TFunction): string {
  switch (guard.is) {
    case "if":
      return guard.name;
    case "inline":
      return t("machines.flow.words.inline");
    case "not":
      return t("machines.flow.words.not", { guard: sayGuard(guard.of, t) });
    default:
      return guard.of.map((g) => sayGuard(g, t)).join(` ${t(`machines.flow.words.${guard.is}`)} `);
  }
}

function sayEvent(event: EventWords, t: TFunction): string {
  switch (event.is) {
    case "event":
      return event.name;
    case "anyOf":
      return t("machines.flow.words.anyOf", { name: event.name });
    case "after":
      return event.delay === "" ? t("machines.flow.words.afterSome") : t("machines.flow.words.after", { delay: event.delay });
    case "done":
    case "failed":
    case "update":
      return event.who === undefined ? t(`machines.flow.words.${event.is}`) : t(`machines.flow.words.${event.is}Who`, { who: event.who });
    default:
      return t(`machines.flow.words.${event.is}`);
  }
}

/** The words in the reader's language (a `description` as written). */
export function say(words: Words, t: TFunction): string {
  if ("said" in words) return words.said;
  const event = sayEvent(words.event, t);
  // The machine's own move, whatever ended: which way it went is what there is to say.
  const own = (words.event.is === "done" || words.event.is === "always") && (words.event.is === "always" || words.event.who === undefined);
  if (words.guard !== undefined) {
    const guard = sayGuard(words.guard, t);
    return own ? guard : t("machines.flow.words.if", { event, guard });
  }
  if (words.otherwise) return own ? t("machines.flow.words.otherwise") : t("machines.flow.words.eventOtherwise", { event });
  return event;
}
