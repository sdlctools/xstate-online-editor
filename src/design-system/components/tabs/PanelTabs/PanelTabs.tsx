import type { ReactNode } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";

import type { VisibleLabel } from "../../a11y";
import { linkProps, type LinkTarget } from "../../link";
import { panelTabIds } from "./panelIds";

/**
 * One tab: its id (the value), its words, and — for a routed strip — where it
 * goes. `icon` is drawn by the `icons` and `cards` looks (decorative: the words
 * name the tab); `caption`, a second line, by `cards` (what the tab works on now).
 */
export type PanelTab = { id: string; label: VisibleLabel; disabled?: boolean; link?: LinkTarget; icon?: ReactNode; caption?: ReactNode };

export type PanelTabsProps = {
  tabs: readonly PanelTab[];
  /** The tab on screen — `false` for none (a routed strip on a route none of them names). */
  value: string | false;
  /** A tab picked; a routed strip's tabs are links and may leave it out. */
  onChange?: (id: string) => void;
  /** `compact` (36 px, a side panel's) or `tall` (48 px, a dialog's). The `strip` look's only. */
  size?: "compact" | "tall";
  /**
   * `strip` (the default): words on a line. `icons`: an icon over each word,
   * sharing the width — a side panel's tabs (Info / Description / Settings).
   * `cards`: each tab an outlined card open at the bottom, an icon in a round
   * badge, the words and a caption, the selected one opening into the panel —
   * a widget's tab bar (Preview / Editor / 3D View). Both are horizontal.
   */
  look?: "strip" | "icons" | "cards";
  /**
   * Share the width equally (the default) or size each tab to its words, from
   * the start, scrolling where they do not fit — the `strip` and `icons` looks
   * (an `icons` strip across a screen's body: Profile / Teams / Projects). A
   * vertical strip and the `cards` look ignore it.
   */
  fullWidth?: boolean;
  /**
   * A strip across the top (the default) or a **sidebar of sections** down
   * the start edge (the theme editor's): the tabs stacked, their
   * words at the start, the up and down arrows moving between them, the
   * divider along the inline end. Absent, today's strip.
   */
  orientation?: "horizontal" | "vertical";
  /** The strip's accessible name. */
  ariaLabel: string;
  /**
   * Links each tab to its panel: the tabs take ids under this
   * prefix and the selected one points at its panel (`aria-controls`), which
   * the host marks with `tabPanelProps(idPrefix, id)`. Unique on the page.
   * Absent, the tabs carry no ids — as before.
   */
  idPrefix?: string;
  /** The strip's test id; each tab is `<testId>-tab-<id>`. */
  testId: string;
  /**
   * The prefix of the tabs' test ids, for a host whose tests named its tabs
   * after itself rather than after the strip. Absent, the strip's `testId`.
   */
  tabTestIdPrefix?: string;
};

/**
 * **A panel's tab strip**: words as written (`textTransform: none`), no minimum tab width, a
 * divider under it. A tab with a `link` is a real link — a routed strip (the
 * Settings tabs) — and `size="tall"` is the dialog's taller strip. With an
 * `idPrefix`, each tab names its panel (`tabPanelProps`);
 * `orientation="vertical"` stands it down the start edge as a sidebar of
 * sections. `look="icons"` and `look="cards"` are a side panel's tabs and a
 * widget's tab bar, the same tablist under them.
 */
function PanelTabs({
  tabs,
  value,
  onChange,
  size = "compact",
  look = "strip",
  fullWidth = true,
  orientation = "horizontal",
  ariaLabel,
  idPrefix,
  testId,
  tabTestIdPrefix = testId,
}: PanelTabsProps) {
  if (look !== "strip") {
    return (
      <LookTabs
        tabs={tabs}
        value={value}
        onChange={onChange}
        look={look}
        fullWidth={fullWidth}
        ariaLabel={ariaLabel}
        idPrefix={idPrefix}
        testId={testId}
        tabTestIdPrefix={tabTestIdPrefix}
      />
    );
  }
  const height = size === "compact" ? 36 : 48;
  const vertical = orientation === "vertical";
  const stretched = fullWidth && !vertical;
  return (
    <Tabs
      value={value}
      onChange={(_event, next: string) => onChange?.(next)}
      orientation={orientation}
      variant={stretched ? "fullWidth" : "scrollable"}
      scrollButtons={stretched || vertical ? undefined : "auto"}
      aria-label={ariaLabel}
      data-testid={testId}
      sx={{
        flexShrink: 0,
        minHeight: height,
        ...(vertical ? { borderInlineEnd: "1px solid" } : { borderBottom: "1px solid" }),
        borderColor: "divider",
        "& .MuiTab-root": {
          minHeight: height,
          minWidth: 0,
          px: vertical ? 1.5 : 1,
          textTransform: "none",
          ...(vertical && { alignItems: "flex-start", textAlign: "start" }),
        },
      }}
    >
      {tabs.map((tab) => (
        <Tab
          key={tab.id}
          value={tab.id}
          label={tab.label}
          disabled={tab.disabled}
          id={idPrefix === undefined ? undefined : panelTabIds(idPrefix, tab.id).tab}
          // Only the selected tab's panel is on the page to point at.
          aria-controls={idPrefix === undefined || tab.id !== value ? undefined : panelTabIds(idPrefix, tab.id).panel}
          data-testid={`${tabTestIdPrefix}-tab-${tab.id}`}
          {...linkProps(tab.link)}
        />
      ))}
    </Tabs>
  );
}

/** The `cards` look's strip height — 80 px — and how far the cards stand below its top. */
const CARDS_HEIGHT = 10;
const CARD_TOP = 0.5;

type LookTabsProps = Pick<PanelTabsProps, "tabs" | "value" | "onChange" | "ariaLabel" | "idPrefix" | "testId"> & {
  look: "icons" | "cards";
  fullWidth: boolean;
  tabTestIdPrefix: string;
};

/** The `icons` and `cards` looks: the same tablist, drawn as a side panel's and a widget's. */
function LookTabs({ tabs, value, onChange, look, fullWidth, ariaLabel, idPrefix, testId, tabTestIdPrefix }: LookTabsProps) {
  const cards = look === "cards";
  // The cards scroll by design; the icons share the width unless told to size to their words.
  const stretched = !cards && fullWidth;
  return (
    <Tabs
      value={value}
      onChange={(_event, next: string) => onChange?.(next)}
      variant={stretched ? "fullWidth" : "scrollable"}
      scrollButtons={stretched ? undefined : "auto"}
      aria-label={ariaLabel}
      data-testid={testId}
      slotProps={cards ? { indicator: { sx: { display: "none" } } } : undefined}
      sx={(theme) => ({
        flexShrink: 0,
        minHeight: cards ? theme.spacing(CARDS_HEIGHT) : 56,
        borderBottom: "1px solid",
        borderColor: "divider",
        ...(cards && { "& .MuiTabs-flexContainer, & .MuiTabs-list": { height: "100%", gap: 0.5, alignItems: "flex-end" } }),
      })}
    >
      {tabs.map((tab) => {
        const selected = tab.id === value;
        const common = {
          value: tab.id,
          disabled: tab.disabled,
          id: idPrefix === undefined ? undefined : panelTabIds(idPrefix, tab.id).tab,
          // Only the selected tab's panel is on the page to point at.
          "aria-controls": idPrefix === undefined || !selected ? undefined : panelTabIds(idPrefix, tab.id).panel,
          "data-testid": `${tabTestIdPrefix}-tab-${tab.id}`,
          ...linkProps(tab.link),
        };
        if (!cards) {
          return (
            <Tab
              key={tab.id}
              {...common}
              // A span, not a fragment: the Tab gives its icon a className.
              icon={tab.icon === undefined ? undefined : <Box component="span" sx={{ display: "inline-flex" }}>{tab.icon}</Box>}
              label={tab.label}
              sx={{ minHeight: 56, minWidth: 0, py: 0.75, px: stretched ? 1 : 2, gap: 0.25, textTransform: "none", fontSize: "0.8125rem", "& .MuiSvgIcon-root": { fontSize: 20 } }}
            />
          );
        }
        return (
          <Tab
            key={tab.id}
            {...common}
            label={
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                {tab.icon !== undefined && (
                  <Avatar
                    aria-hidden
                    sx={{
                      width: 36,
                      height: 36,
                      flexShrink: 0,
                      bgcolor: selected ? "primary.main" : "action.active",
                      color: selected ? "primary.contrastText" : "background.paper",
                      "& .MuiSvgIcon-root": { fontSize: 20 },
                    }}
                  >
                    {tab.icon}
                  </Avatar>
                )}
                <Box sx={{ minWidth: 0, textAlign: "start" }}>
                  <Typography variant="body2" component="span" sx={{ display: "block", fontWeight: 500, lineHeight: "16px", whiteSpace: "nowrap" }}>
                    {tab.label}
                  </Typography>
                  {tab.caption !== undefined && (
                    <Typography
                      variant="caption"
                      component="span"
                      sx={{ display: "block", color: "text.secondary", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                    >
                      {tab.caption}
                    </Typography>
                  )}
                </Box>
              </Box>
            }
            sx={(theme) => ({
              flex: "1 1 0",
              minWidth: "fit-content",
              maxWidth: 240,
              height: theme.spacing(CARDS_HEIGHT - CARD_TOP),
              minHeight: 0,
              px: 2,
              alignItems: "stretch",
              justifyContent: "center",
              textTransform: "none",
              color: "text.primary",
              border: "1px solid",
              borderColor: "divider",
              borderBottom: 0,
              borderStartStartRadius: theme.spacing(1),
              borderStartEndRadius: theme.spacing(1),
              bgcolor: "background.paper",
              "&.Mui-selected": { color: "text.primary", bgcolor: "background.default" },
              "&.Mui-disabled": { opacity: 0.5 },
            })}
          />
        );
      })}
    </Tabs>
  );
}

export default PanelTabs;
