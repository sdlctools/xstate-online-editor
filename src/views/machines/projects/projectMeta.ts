/**
 * **`project.json`, the mark and description of a project** — the same file wherever the project is kept (a shipped
 * example, My projects, the Local folder), so it moves between them as it is:
 *
 * ```json
 * { "title": "Starter (yours)", "description": { "en": "…", "he": "…" }, "origin": "examples/basics/starter" }
 * ```
 *
 * - `title`: a string (the reader's own words, the same in every language) or `{ "en": …, "he": … }` (an example's).
 * - `description` (optional): the same shapes.
 * - `origin` (optional): the shipped example it was cloned from, as `examples/<its path>` — what **Reset changes**
 *   brings back (that example's files as they are now).
 *
 * Kept as the JSON object it is (`ProjectMeta`): keys the studio doesn't know stay, written back as they were.
 */
import type { LocalizedText } from "../../../lib/localizedText";

/** A `project.json`, as its JSON object. */
export type ProjectMeta = Readonly<Record<string, unknown>>;

/** Where the shipped examples' paths start in an `origin` (`examples/basics/starter`). */
export const ORIGIN_PREFIX = "examples/";

/** A `project.json`'s text as its object; `{}` when it isn't a JSON object. */
export function metaFromText(text: string): ProjectMeta {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as ProjectMeta) : {};
  } catch {
    return {};
  }
}

/** A `project.json`'s text: two-space JSON and a final line break, as a person would write it. */
export const metaText = (meta: ProjectMeta): string => `${JSON.stringify(meta, null, 2)}\n`;

/** A text of `project.json`: `{ en, he? }` as it is; a string the same in every language (`same`) or English. */
export function textOf(value: unknown, same = false): LocalizedText | undefined {
  if (typeof value === "string") return value.trim() === "" ? undefined : same ? { en: value, he: value } : { en: value };
  if (typeof value !== "object" || value === null) return undefined;
  const { en, he } = value as { en?: unknown; he?: unknown };
  return typeof en === "string" ? { en, ...(typeof he === "string" ? { he } : {}) } : undefined;
}

/** A project's title: its `project.json`'s (a string is the same in every language), else its folder's name. */
export const titleOf = (meta: ProjectMeta, path: string): LocalizedText => {
  const name = path.slice(path.lastIndexOf("/") + 1);
  return textOf(meta.title, true) ?? { en: name, he: name };
};

/** A project's description, when it says one. */
export const descriptionOf = (meta: ProjectMeta): LocalizedText | undefined => textOf(meta.description);

/** The example a project was cloned from (`basics/starter`, its path among the examples), when it says one. */
export function originOf(meta: ProjectMeta): string | undefined {
  const origin = meta.origin;
  return typeof origin === "string" && origin.startsWith(ORIGIN_PREFIX) && origin.length > ORIGIN_PREFIX.length ? origin.slice(ORIGIN_PREFIX.length) : undefined;
}

/** A new project's description: its title, and the example it was cloned from (its path among the examples). */
export const newMeta = (title: string, origin?: string): ProjectMeta => ({ title, ...(origin !== undefined ? { origin: `${ORIGIN_PREFIX}${origin}` } : {}) });

/** The description with a new title (the reader's words), the rest kept. */
export const withTitle = (meta: ProjectMeta, title: string): ProjectMeta => ({ ...meta, title });

/** Do two descriptions differ (as their JSON)? */
export const metaDiffers = (a: ProjectMeta, b: ProjectMeta): boolean => JSON.stringify(a) !== JSON.stringify(b);
