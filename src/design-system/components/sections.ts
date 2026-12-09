import type { GallerySectionEntry } from "../gallery/types";

/**
 * **The design system's MAIN sections**, in the order the gallery
 * shows them. Each is a folder under `components/` holding its base
 * components and their variations, and an `index.ts` that is the section's
 * whole public surface — a screen imports from a section's `index.ts` and
 * nowhere deeper.
 *
 * Adding a section is a folder, its `index.ts`, and an entry here. The titles
 * are the dev-only gallery's, so they are plain English, not catalog keys.
 *
 * A section whose list grows long may list its **categories** (`groups`), in
 * order; each of its components names one in its gallery (`group`), and the
 * gallery's menu lists the categories with their components. Only the menu
 * changes: a screen still imports from the section's `index.ts`. A section
 * without `groups` lists its components directly.
 */
export const SECTIONS = [
  { id: "dialogs", title: "Dialogs" },
  { id: "tables", title: "Tables" },
  {
    id: "forms",
    title: "Forms",
    groups: [
      { id: "text", title: "Text" },
      { id: "numbers", title: "Numbers" },
      { id: "choices", title: "Choices" },
      { id: "dates-files", title: "Dates and files" },
      { id: "layout", title: "Labels and layout" },
    ],
  },
  { id: "autocompletes", title: "Autocompletes" },
  { id: "feedback", title: "Feedback" },
  { id: "states", title: "States" },
  {
    id: "toolbars",
    title: "Toolbars",
    groups: [
      { id: "actions", title: "Buttons and actions" },
      { id: "bars", title: "Bars and headers" },
    ],
  },
  {
    id: "navigation",
    title: "Navigation",
    groups: [
      { id: "sidebars", title: "Sidebars and link lists" },
      { id: "wayfinding", title: "Where the reader is" },
    ],
  },
  { id: "tabs", title: "Tabs" },
  { id: "menus", title: "Menus" },
  { id: "lists", title: "Lists" },
  { id: "cards", title: "Cards" },
  { id: "surfaces", title: "Surfaces" },
  { id: "charts", title: "Charts" },
  { id: "content", title: "Content" },
] as const satisfies readonly GallerySectionEntry[];

export type SectionId = (typeof SECTIONS)[number]["id"];
