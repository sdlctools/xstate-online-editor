/**
 * **What a state may say about itself to the Flow view**: `meta.flow`, read and never required. The shape, and what the
 * view shows without it, are documented in one place: `docs/flow-view.md`.
 */

/** Who works in a state, as a machine may say it. */
export const FLOW_WHO = ["agent", "agents", "person", "script", "job", "timer"] as const;
export type FlowWho = (typeof FLOW_WHO)[number];

/** Words, or a function of the snapshot for what changes. */
export type FlowText = string | ((snapshot: never) => unknown);

export type FlowMeta = { who?: FlowWho; role?: FlowText; model?: FlowText; gives?: FlowText; progress?: FlowText };

const isText = (value: unknown): value is FlowText => typeof value === "string" || typeof value === "function";

/** A state's `meta` → its `flow`, each part kept only when it is what it should be; `null` when nothing is. */
export function flowMetaOf(meta: unknown): FlowMeta | null {
  const flow = (meta as { flow?: unknown } | null | undefined)?.flow;
  if (typeof flow !== "object" || flow === null) return null;
  const { who, role, model, gives, progress } = flow as Record<string, unknown>;
  const out: FlowMeta = {
    ...((FLOW_WHO as readonly unknown[]).includes(who) ? { who: who as FlowWho } : {}),
    ...(isText(role) ? { role } : {}),
    ...(isText(model) ? { model } : {}),
    ...(isText(gives) ? { gives } : {}),
    ...(isText(progress) ? { progress } : {}),
  };
  return Object.keys(out).length === 0 ? null : out;
}

/**
 * The words of a `role`, `model`, `gives` or `progress` now: a function is asked with the snapshot, every time it is drawn (a
 * child's progress changes while the parent's snapshot stays the same object). One that throws, or gives anything but
 * words, gives none.
 */
export function textOf(text: FlowText | undefined, snapshot: unknown): string | null {
  if (text === undefined) return null;
  let value: unknown = text;
  if (typeof text === "function") {
    if (snapshot === null || snapshot === undefined) return null;
    try {
      value = text(snapshot as never);
    } catch {
      return null;
    }
  }
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}
