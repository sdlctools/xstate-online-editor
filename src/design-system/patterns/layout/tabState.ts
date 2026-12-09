import { useState, type ReactNode } from "react";

import type { VisibleLabel } from "../../components/a11y";

/** One tab of a layout pattern (`InspectorPanel`, `DetailTabs`): its id, its words, and what it shows. */
export type LayoutTab = { id: string; label: VisibleLabel; content: ReactNode };

/**
 * **The tab on screen, controlled or not** — the one rule `InspectorPanel`
 * and `DetailTabs` share: with `tab` the caller owns it (from the URL, say)
 * and a pick is only reported; without, the pattern keeps it, the first tab
 * first. A `tab` no entry names shows the first tab.
 */
export const useActiveTab = <T extends { id: string }>(
  tabs: readonly T[],
  tab: string | undefined,
  onTabChange: ((id: string) => void) | undefined,
): { active: T | undefined; select: (id: string) => void } => {
  const [inner, setInner] = useState<string | undefined>(undefined);
  const active = tabs.find((entry) => entry.id === (tab ?? inner)) ?? tabs[0];
  const select = (id: string) => {
    if (tab === undefined) setInner(id);
    onTabChange?.(id);
  };
  return { active, select };
};
