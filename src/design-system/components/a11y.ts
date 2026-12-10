import type { ReactNode } from "react";

/**
 * **Words that name something** — a field's label, a dialog's
 * title, a button's text: anything React renders **but** nothing at all
 * (`null`, `undefined`, a boolean). A prop typed this way cannot be left
 * out or switched off, so the control it names always has an accessible
 * name. (An empty string still types; a screen's axe check catches it.)
 */
export type VisibleLabel = Exclude<ReactNode, null | undefined | boolean>;

/**
 * **Read, not seen** — the `sx` that takes an element out of sight
 * but leaves it in the accessibility tree: a screen reader's hint, the page's
 * `h1` where the design has no visible title. `position: absolute`, so it
 * takes no room in any layout.
 */
export const visuallyHidden = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;
