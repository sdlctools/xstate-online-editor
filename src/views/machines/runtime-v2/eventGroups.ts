/**
 * **The Controls' events, grouped by namespace** — Runtime v2's sidebar draws the picked actor's events under a
 * heading per namespace (`EVENTS.EXTERNAL`, `EVENTS.SIM`, `EVENTS.FACTS`, …), the convention of its draft machine:
 * `EVENTS.<DOMAIN>.<NOUN>.<VERB>`, the namespace saying where the event comes from (planner §5c);
 * `EVENTS.EXTERNAL` is outside the machine, whoever sends it, a person or a program.
 *
 * The events only machines send each other — requests to the station and its replies (`EVENTS.API`), what a run
 * reports (`EVENTS.RUN`), the broker's asks and answers (`EVENTS.PERMISSION`), an agent session telling its issue
 * (`EVENTS.AGENT`) — are **internal**: hidden unless asked for. An event outside the convention (another example's
 * `APPROVE`) sits in a group of its own with no namespace.
 *
 * Plain functions, no React.
 */

/** The prefix every namespaced event starts with. */
export const EVENTS_PREFIX = "EVENTS.";

/** The namespaces of the events machines send each other, hidden by default. */
export const INTERNAL_NAMESPACES: readonly string[] = ["EVENTS.API", "EVENTS.RUN", "EVENTS.PERMISSION", "EVENTS.AGENT"];

/** The namespaces listed first, in this order: those from outside the machine, the world's (the simulator's), the sync's. */
export const LEADING_NAMESPACES: readonly string[] = ["EVENTS.EXTERNAL", "EVENTS.SIM", "EVENTS.FACTS"];

/** An event as a button shows it: its type, and its text (the type less `EVENTS.`). */
export type GroupedEvent = { type: string; text: string };

/** A namespace's events, in the order given; `namespace` `null` for the events outside the convention. */
export type EventGroup = { namespace: string | null; internal: boolean; events: GroupedEvent[] };

/** `EVENTS.EXTERNAL.APPROVE` → `EVENTS.EXTERNAL`; an event outside the convention (no domain after the prefix) → `null`. */
export function namespaceOf(type: string): string | null {
  if (!type.startsWith(EVENTS_PREFIX)) return null;
  const domain = type.slice(EVENTS_PREFIX.length).split(".")[0];
  return domain === "" ? null : `${EVENTS_PREFIX}${domain}`;
}

/** Whether only machines send it (its namespace is internal). */
export const isInternal = (type: string): boolean => {
  const namespace = namespaceOf(type);
  return namespace !== null && INTERNAL_NAMESPACES.includes(namespace);
};

/** A button's text: the type less the leading `EVENTS.` (its heading names the namespace). */
export const eventButtonText = (type: string): string => (namespaceOf(type) === null ? type : type.slice(EVENTS_PREFIX.length));

/** Where a group sorts: the leading namespaces, then the rest by first appearance, then the un-namespaced, then the internal ones. */
function rankOf(group: EventGroup): number {
  if (group.internal) return 3;
  if (group.namespace === null) return 2;
  return LEADING_NAMESPACES.includes(group.namespace) ? 0 : 1;
}

/**
 * **The events, grouped**: a group per namespace, each keeping the events' order. The leading namespaces come
 * first in their own order, then any other by first appearance, then the events outside the convention, then — only
 * when `showInternal` — the internal ones. `hidden` counts the internal events left out.
 */
export function groupEvents(events: readonly string[], { showInternal }: { showInternal: boolean }): { groups: EventGroup[]; hidden: number } {
  const byNamespace = new Map<string | null, EventGroup>();
  let hidden = 0;
  for (const type of events) {
    const namespace = namespaceOf(type);
    const internal = isInternal(type);
    if (internal && !showInternal) {
      hidden += 1;
      continue;
    }
    let group = byNamespace.get(namespace);
    if (group === undefined) {
      group = { namespace, internal, events: [] };
      byNamespace.set(namespace, group);
    }
    group.events.push({ type, text: eventButtonText(type) });
  }
  const groups = [...byNamespace.values()];
  const leadingIndex = (group: EventGroup) => (group.namespace === null ? 0 : LEADING_NAMESPACES.indexOf(group.namespace));
  // A stable sort: within a rank, first appearance (the leading ones by their fixed order).
  groups.sort((a, b) => rankOf(a) - rankOf(b) || (rankOf(a) === 0 ? leadingIndex(a) - leadingIndex(b) : 0));
  return { groups, hidden };
}

/** Whether any of the events is internal: the switch is worth showing. */
export const hasInternal = (events: readonly string[]): boolean => events.some(isInternal);
