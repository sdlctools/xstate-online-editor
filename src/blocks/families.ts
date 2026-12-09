/**
 * **The blocks' families**, in the order the gallery's Blocks tier shows
 * them. A block is the app's own component: complex, **domain-aware** and
 * presentational — it knows the app's data shapes (a record, its status)
 * but never where they come from (`docs/design/blocks.md`).
 *
 * A family is a folder under `src/blocks/` holding its blocks, each a folder
 * of its own, and an `index.ts` that is the family's whole public surface: a
 * screen imports a block from its family's `index.ts` and nowhere deeper.
 * A family is registered here before its first block; an empty one is not
 * shown in the gallery. The titles are the dev-only gallery's, so they are
 * plain English, not catalog keys.
 *
 * `general` is a placeholder so the registry is never empty: rename it, or
 * add the app's own families (`tables`, `cards`, `panels`, `status`, …) and
 * drop it once they hold blocks.
 */
export const BLOCK_FAMILIES = [
  { id: "general", title: "General" },
] as const;

export type BlockFamilyId = (typeof BLOCK_FAMILIES)[number]["id"];
