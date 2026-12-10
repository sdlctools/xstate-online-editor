/**
 * **The design system's base sections.** Each is a folder under `components/`
 * holding its base components, and an `index.ts` that is the section's whole
 * public surface — a screen imports from a section's `index.ts` and nowhere
 * deeper. The conventions test (`conventions.test.ts`) holds every component
 * folder to a registered section and every section to a component.
 *
 * Adding a section is a folder, its `index.ts`, a doc in
 * `docs/design/sections/` and an entry here.
 */
export const SECTIONS = [
  { id: "dialogs", title: "Dialogs" },
  { id: "forms", title: "Forms" },
  { id: "feedback", title: "Feedback" },
  { id: "states", title: "States" },
  { id: "toolbars", title: "Toolbars" },
  { id: "navigation", title: "Navigation" },
  { id: "tabs", title: "Tabs" },
  { id: "menus", title: "Menus" },
  { id: "content", title: "Content" },
] as const satisfies readonly { id: string; title: string }[];

export type SectionId = (typeof SECTIONS)[number]["id"];
