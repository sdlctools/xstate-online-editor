import type { KeyboardEvent, ReactNode } from "react";
import CloseRounded from "@mui/icons-material/CloseRounded";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

import type { VisibleLabel } from "../../../components/a11y";
import { PanelTabs, tabPanelProps } from "../../../components/tabs";
import { IconAction } from "../../../components/toolbars";
import { useActiveTab, type LayoutTab } from "../tabState";

export type InspectorTab = LayoutTab;

export type InspectorPanelProps = {
  /** What is inspected — the panel's heading. */
  title: VisibleLabel;
  subtitle?: ReactNode;
  /** The title's heading level (default 2). */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** Shown at the end of the header (a `StateBadge`, actions). */
  headerEnd?: ReactNode;
  tabs: readonly InspectorTab[];
  /** The tab on screen (controlled); absent, the panel keeps it, the first tab first. */
  tab?: string;
  onTabChange?: (id: string) => void;
  /** Absent, no close button and Escape does nothing. */
  onClose?: () => void;
  /** The close button's accessible name. */
  closeLabel: string;
  /** The panel's `complementary` name ("Details"). */
  ariaLabel: string;
  /** The tab strip's accessible name ("Sections") — its own, not the panel's. */
  tabsLabel: string;
  /** The root; `-close`, `-tabs`, `-tab-<id>`, `-panel`. Also the tabs' id prefix, so unique on the page. */
  testId: string;
};

/**
 * **A side panel that inspects what is selected**: a header (title,
 * subtitle, a header-end slot, close), a tab strip (`PanelTabs`) and a
 * scrolling body; the header stays while the body scrolls. Escape inside the
 * panel calls `onClose` — unless something inside already used it (a search
 * box clearing, a menu closing: `event.defaultPrevented`). Controlled with
 * `tab` + `onTabChange`, or uncontrolled. Sits well in `SplitPanes`' end pane.
 */
function InspectorPanel({
  title,
  subtitle,
  headingLevel = 2,
  headerEnd,
  tabs,
  tab,
  onTabChange,
  onClose,
  closeLabel,
  ariaLabel,
  tabsLabel,
  testId,
}: InspectorPanelProps) {
  const { active, select } = useActiveTab(tabs, tab, onTabChange);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || onClose === undefined) return;
    event.preventDefault();
    onClose();
  };

  return (
    <Box
      component="aside"
      aria-label={ariaLabel}
      data-testid={testId}
      onKeyDown={handleKeyDown}
      sx={{ display: "flex", flexDirection: "column", minHeight: 0, height: "100%", bgcolor: "background.paper" }}
    >
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, px: 2, pt: 1.5, pb: 1, flexShrink: 0 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle1" component={`h${headingLevel}`} dir="auto" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
            {title}
          </Typography>
          {subtitle !== undefined && (
            <Typography variant="body2" dir="auto" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        {headerEnd}
        {onClose !== undefined && (
          <IconAction label={closeLabel} onClick={onClose} testId={`${testId}-close`}>
            <CloseRounded fontSize="small" />
          </IconAction>
        )}
      </Box>
      <PanelTabs
        tabs={tabs.map((entry) => ({ id: entry.id, label: entry.label }))}
        value={active?.id ?? false}
        onChange={select}
        ariaLabel={tabsLabel}
        idPrefix={testId}
        testId={`${testId}-tabs`}
      />
      {active !== undefined && (
        <Box
          {...tabPanelProps(testId, active.id)}
          // The body scrolls: focusable, so the keyboard can scroll it when it holds nothing focusable.
          tabIndex={0}
          data-testid={`${testId}-panel`}
          sx={(theme) => ({ flex: 1, minHeight: 0, overflowY: "auto", p: 2, "&:focus-visible": { ...theme.mixins.focusRing } })}
        >
          {active.content}
        </Box>
      )}
    </Box>
  );
}

export default InspectorPanel;
