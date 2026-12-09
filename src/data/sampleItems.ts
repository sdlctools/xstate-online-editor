/**
 * **Sample data** for the example screens (`views/items/`). Content, not
 * chrome: names and descriptions are shown as written, in whatever language
 * they are in (one is Hebrew, to show `dir="auto"` at work). Replace this
 * with a real source — an API client in `src/api/`, a store — and keep the
 * screens reading it through one module, so tests can mock it there.
 */
export type ItemStatus = "draft" | "active" | "archived";

export type Item = {
  id: string;
  name: string;
  description: string;
  status: ItemStatus;
  /** ISO 8601. */
  updated: string;
};

export const sampleItems: readonly Item[] = [
  {
    id: "first",
    name: "First item",
    description: "An active item, to show a record's own page.",
    status: "active",
    updated: "2026-10-20T09:30:00Z",
  },
  {
    id: "second",
    name: "Second item",
    description: "Still a draft.",
    status: "draft",
    updated: "2026-10-18T14:05:00Z",
  },
  {
    id: "third",
    name: "פריט שלישי",
    description: "שם ותיאור בעברית: מוצגים מימין לשמאל גם בממשק באנגלית.",
    status: "archived",
    updated: "2026-09-30T08:00:00Z",
  },
];

/** The item with `id`, or `undefined`. */
export const itemById = (id: string | undefined): Item | undefined => sampleItems.find((item) => item.id === id);
