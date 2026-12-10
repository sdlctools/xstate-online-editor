/**
 * **The patterns tier's sections.** A pattern is a complex but **generic**
 * component — it knows no domain, no record, no store and no route — composed
 * from the base components of `components/` (`docs/design/README.md`). Each
 * section is a folder under `patterns/` holding its patterns, and an
 * `index.ts` that is the section's whole public surface: a screen imports
 * from a section's `index.ts` and nowhere deeper.
 *
 * Adding a section is a folder, its `index.ts`, a doc in
 * `docs/design/sections/patterns/` and an entry here — the same as a base
 * section (`components/sections.ts`).
 */
export const PATTERN_SECTIONS = [
  { id: "trees", title: "Trees" },
  { id: "layout", title: "Layout" },
] as const;

export type PatternSectionId = (typeof PATTERN_SECTIONS)[number]["id"];
