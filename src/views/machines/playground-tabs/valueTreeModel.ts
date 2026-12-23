/**
 * **A value as a tree of keys and values**, for the Context tab's Key-value view (`ValueTree.tsx`): what opens, what a
 * closed one says is in it, how a plain value is told from a text that reads the same, and what an event changed. Any
 * value, any machine: nothing is declared. Plain data in, plain data out.
 *
 * From agentic-state's instance page (`userapp/src/views/instances/valueTreeModel.ts`: the branches, the trimming, a
 * path per value). Here besides: the kinds of a plain value, what a machine in a browser may hold that JSON can't (an
 * actor, a function, a `Map`, a date), a closed object's keys, and the changes.
 */

/** Characters, and lines, of a text shown before it is trimmed. */
export const TRIM_AT = 160;
export const TRIM_LINES = 4;
/** A closed object names this many of its keys. */
const KEYS_SHOWN = 4;
/** Values inside values are compared this deep. */
const DEPTH_MAX = 24;

export type Branch = { kind: "object" | "list"; entries: [string, unknown][] };
export type Leaf = { kind: "text" | "number" | "boolean" | "null" | "undefined" | "other"; text: string };

const isActor = (value: object): value is { id: string } => "getSnapshot" in value && "send" in value && "id" in value;

/** What opens, and its entries in their order; `null` for a plain value. */
export function branchOf(value: unknown): Branch | null {
  if (typeof value !== "object" || value === null) return null;
  if (Array.isArray(value)) return { kind: "list", entries: value.map((v, i) => [String(i), v]) };
  if (value instanceof Set) return { kind: "list", entries: [...value].map((v, i) => [String(i), v]) };
  if (value instanceof Map) return { kind: "object", entries: [...value].map(([k, v]) => [String(k), v]) };
  if (value instanceof Date || value instanceof Error || value instanceof RegExp || isActor(value)) return null;
  return { kind: "object", entries: Object.entries(value) };
}

/** A plain value's kind and its words. */
export function leafOf(value: unknown): Leaf {
  if (value === null) return { kind: "null", text: "null" };
  switch (typeof value) {
    case "string":
      return { kind: "text", text: value };
    case "number":
      return { kind: "number", text: String(value) };
    case "bigint":
      return { kind: "number", text: `${value}n` };
    case "boolean":
      return { kind: "boolean", text: String(value) };
    case "undefined":
      return { kind: "undefined", text: "undefined" };
    case "function":
      return { kind: "other", text: `ƒ ${value.name || "anonymous"}` };
    default:
      if (value instanceof Date) return { kind: "other", text: Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString() };
      return { kind: "other", text: typeof value === "object" && isActor(value) ? `actor ${value.id}` : String(value) };
  }
}

/** A text that would be read as something else — `"3"`, `"null"`, spaces at its ends — is drawn in quotes. */
export const needsQuotes = (text: string): boolean =>
  text !== "" && text.length <= 40 && (text.trim() !== text || ["null", "undefined", "true", "false"].includes(text) || !Number.isNaN(Number(text)));

/** A text's first part, and how many more characters it has (0: all of it is shown). */
export function trimmed(text: string): { shown: string; more: number } {
  let end = text.split("\n", TRIM_LINES).join("\n").length;
  // A few characters more are shown rather than counted.
  if (end > TRIM_AT + 20) end = TRIM_AT;
  if (text.length - end <= 20 && !text.slice(end + 1).includes("\n")) return { shown: text, more: 0 };
  // Never half of a character written as two.
  if (/[\uD800-\uDBFF]/.test(text[end - 1] ?? "")) end -= 1;
  return { shown: text.slice(0, end), more: text.length - end };
}

/** A closed object's keys: the first few, and how many more. */
export const keysOf = ({ entries }: Branch): { shown: string[]; more: number } => {
  // One more is named rather than counted.
  const n = entries.length === KEYS_SHOWN + 1 ? entries.length : KEYS_SHOWN;
  return { shown: entries.slice(0, n).map(([key]) => key), more: Math.max(0, entries.length - n) };
};

/** A value's place, from its parent's: a JSON Pointer (`/roles/planner`), which outlives the value there. */
export const childPath = (path: string, key: string) => `${path}/${key.replace(/~/g, "~0").replace(/\//g, "~1")}`;

/** What was at a place before the last event: a value, nothing (`"new"`), or no telling (`undefined`: nothing is marked). */
export type Before = { value: unknown } | "new" | undefined;
/** `own`: the value itself is new, or another, or has lost some of its keys; `inside`: a value in it is new or another. */
export type Change = { own: "new" | "changed" | null; inside: boolean };

const NO_CHANGE: Change = { own: null, inside: false };

/** Two values say the same. One kept as it was, which most are, is the same object. */
export function same(a: unknown, b: unknown, depth = 0): boolean {
  if (Object.is(a, b)) return true;
  const [x, y] = [branchOf(a), branchOf(b)];
  if (x === null || y === null) {
    if (x !== null || y !== null) return false;
    const [p, q] = [leafOf(a), leafOf(b)];
    return p.kind === q.kind && p.text === q.text && typeof a !== "function";
  }
  if (depth > DEPTH_MAX || x.kind !== y.kind || x.entries.length !== y.entries.length) return false;
  const was = new Map(x.entries);
  return y.entries.every(([key, value]) => was.has(key) && same(was.get(key), value, depth + 1));
}

/** The entries before, when it was such a branch too. */
const entriesBefore = (before: Before, now: Branch): Map<string, unknown> | null => {
  const was = typeof before === "object" ? branchOf(before.value) : null;
  return was !== null && was.kind === now.kind ? new Map(was.entries) : null;
};

export function changeOf(before: Before, now: unknown): Change {
  if (before === undefined) return NO_CHANGE;
  if (before === "new") return { own: "new", inside: false };
  if (same(before.value, now)) return NO_CHANGE;
  const branch = branchOf(now);
  const was = branch === null ? null : entriesBefore(before, branch);
  if (branch === null || was === null) return { own: "changed", inside: false };
  const keys = new Set(branch.entries.map(([key]) => key));
  return {
    own: [...was.keys()].some((key) => !keys.has(key)) ? "changed" : null,
    inside: branch.entries.some(([key, value]) => !was.has(key) || !same(was.get(key), value)),
  };
}

/** What was at a branch's key before: no telling inside a value that is new itself, whose mark says it all. */
export function childBefore(before: Before, now: Branch, key: string): Before {
  const was = entriesBefore(before, now);
  if (was === null) return undefined;
  return was.has(key) ? { value: was.get(key) } : "new";
}
