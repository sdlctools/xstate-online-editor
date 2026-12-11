import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Tab, { type TabProps } from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";

import { visuallyHidden, type VisibleLabel } from "../../a11y";
import { linkProps, type LinkTarget } from "../../link";
import { IconAction } from "../../toolbars";
import { panelTabIds } from "./panelIds";

/**
 * One tab: its id (the value), its words, and — for a routed strip — where it
 * goes. `icon` is drawn by the `icons` and `cards` looks (decorative: the words
 * name the tab); `caption`, a second line, by `cards` (what the tab works on now).
 * `closable: false` keeps a tab open when the strip has `onClose` (absent, it closes).
 */
export type PanelTab = { id: string; label: VisibleLabel; disabled?: boolean; link?: LinkTarget; icon?: ReactNode; caption?: ReactNode; closable?: boolean };

/**
 * **Closing tabs** (the `strip` look's): `onClose` asks the host to close a tab — the host drops it from `tabs` and,
 * when it was the one on screen, picks the next `value`. `closeLabel` names the close button, in the host's words
 * ("Close {{label}}"), so it is required with `onClose`. Absent, no tab closes — as before.
 */
type CloseProps =
  | { onClose?: undefined; closeLabel?: undefined }
  | {
      /** A tab closed, by its ×, `Delete` while it has the focus, a middle click, or the close button. */
      onClose: (id: string) => void;
      /** The close button's accessible name for a tab, and its ×'s tooltip: "Close {{label}}". */
      closeLabel: (tab: PanelTab) => string;
    };

export type PanelTabsProps = CloseProps & {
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
   * the start edge: the tabs stacked, their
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
 *
 * **Closing tabs** (`onClose`, the `strip` look): a tablist may own nothing but tabs (WAI-ARIA; axe's
 * `aria-required-children` fails a button anywhere inside one) and a tab may hold no control, so the close controls
 * stay out of both:
 * - each closable tab sits in a wrapper with its **×** beside it, a sibling of the tab — the pointer's: out of the
 *   accessibility tree and out of the focus order, its tooltip the `closeLabel`. Clicking it neither picks the tab
 *   nor moves the focus. A **middle click** on the tab or its × closes it too;
 * - the keyboard's and a screen reader's way: **`Delete`** on a focused closable tab (which says so,
 *   `aria-keyshortcuts="Delete"`), and the **close button** after the tablist — a real button named
 *   `closeLabel(tab)` for the tab on screen, one Tab stop after the strip, out of the arrows' roving, out of sight
 *   until it has the focus;
 * - after a close from inside the strip (`Delete`, the close button) the focus goes to the tab the host puts on
 *   screen when the closed one was, otherwise to the tab before it (the one after, for the first).
 *   A close by the pointer leaves the focus where it was.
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
  onClose,
  closeLabel,
}: PanelTabsProps) {
  const closing = useClosing(tabs, value);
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
  const strip = (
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
        ...(onClose !== undefined && { flex: 1, minWidth: 0 }),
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
      {tabs.map((tab) => {
        const tabProps = {
          value: tab.id,
          label: tab.label,
          disabled: tab.disabled,
          id: idPrefix === undefined ? undefined : panelTabIds(idPrefix, tab.id).tab,
          // Only the selected tab's panel is on the page to point at.
          "aria-controls": idPrefix === undefined || tab.id !== value ? undefined : panelTabIds(idPrefix, tab.id).panel,
          "data-testid": `${tabTestIdPrefix}-tab-${tab.id}`,
          ...linkProps(tab.link),
        };
        if (onClose === undefined || closeLabel === undefined) return <Tab key={tab.id} {...tabProps} />;
        const closable = tab.closable !== false;
        return (
          <ClosableTab
            key={tab.id}
            {...tabProps}
            tabRef={closing.tabRef(tab.id)}
            close={closable ? () => closing.close(tab.id, onClose) : undefined}
            closeHint={closable ? closeLabel(tab) : undefined}
            closeTestId={`${tabTestIdPrefix}-close-${tab.id}`}
            vertical={vertical}
          />
        );
      })}
    </Tabs>
  );
  if (onClose === undefined || closeLabel === undefined) return strip;
  const selected = tabs.find((tab) => tab.id === value);
  return (
    <Box ref={closing.rootRef} sx={{ display: "flex", flexDirection: vertical ? "column" : "row", alignItems: vertical ? "stretch" : "center", flexShrink: 0, minWidth: 0 }}>
      {strip}
      {selected !== undefined && selected.closable !== false && !selected.disabled && (
        // The keyboard's and a screen reader's close, for the tab on screen: outside the tablist (which owns only
        // tabs), the Tab stop after it, seen while it has the focus.
        <Box sx={{ display: "inline-flex", "&:not(:focus-within)": visuallyHidden }}>
          <IconAction label={closeLabel(selected)} onClick={() => closing.close(selected.id, onClose)} testId={`${testId}-close`}>
            <CloseRoundedIcon fontSize="small" />
          </IconAction>
        </Box>
      )}
    </Box>
  );
}

/**
 * The closing's bookkeeping: each tab's element (to focus), and the close in flight — when the focus was in the
 * strip, it is handed to a tab once the host has dropped the closed one (and, when it was on screen, picked the next).
 */
function useClosing(tabs: readonly PanelTab[], value: string | false) {
  const rootRef = useRef<HTMLDivElement>(null);
  const elements = useRef(new Map<string, HTMLElement>());
  const pending = useRef<{ id: string; wasSelected: boolean; fallback: string | undefined } | null>(null);
  const refs = useRef(new Map<string, (element: HTMLElement | null) => void>());

  useEffect(() => {
    const closed = pending.current;
    if (closed === null || tabs.some((tab) => tab.id === closed.id)) return;
    // The host has not handed the screen over yet.
    if (closed.wasSelected && value === closed.id) return;
    pending.current = null;
    const present = (id: string | false | undefined): id is string => id !== undefined && id !== false && tabs.some((tab) => tab.id === id);
    const target = closed.wasSelected && present(value) ? value : present(closed.fallback) ? closed.fallback : present(value) ? value : tabs[0]?.id;
    if (target !== undefined) elements.current.get(target)?.focus();
  }, [tabs, value]);

  return {
    rootRef,
    /** A stable ref per tab, so the map follows the tabs on the page. */
    tabRef: (id: string) => {
      let ref = refs.current.get(id);
      if (ref === undefined) {
        ref = (element) => {
          if (element === null) elements.current.delete(id);
          else elements.current.set(id, element);
        };
        refs.current.set(id, ref);
      }
      return ref;
    },
    close: (id: string, onClose: (id: string) => void) => {
      const root = rootRef.current;
      const focusInStrip = root !== null && root.contains(root.ownerDocument.activeElement);
      if (focusInStrip) {
        const at = tabs.findIndex((tab) => tab.id === id);
        pending.current = { id, wasSelected: id === value, fallback: (tabs[at - 1] ?? tabs[at + 1])?.id };
      } else {
        pending.current = null;
      }
      onClose(id);
    },
  };
}

type ClosableTabProps = TabProps & {
  /** Given by the strip's `Tabs` (`variant="fullWidth"`), passed on to the `Tab`. */
  fullWidth?: boolean;
  tabRef: Ref<HTMLDivElement>;
  /** Closes the tab; absent, the tab stays (`closable: false`). */
  close: (() => void) | undefined;
  closeHint: string | undefined;
  closeTestId: string;
  vertical: boolean;
  "data-testid": string;
};

/**
 * A tab of a closing strip, with its × beside it in a wrapper: the strip's `Tabs` hands its props (selected,
 * onChange, …) to this element, which passes them on to the `Tab`. The wrapper is no control and has no role, so
 * the tablist still owns the tab alone; the × is out of the accessibility tree.
 */
function ClosableTab({ tabRef, close, closeHint, closeTestId, vertical, onKeyDown, ...tabProps }: ClosableTabProps) {
  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (close === undefined || event.key !== "Delete" || event.defaultPrevented) return;
    event.preventDefault();
    close();
  };
  // The middle button: no autoscroll on its press, the tab closed on its click.
  const onMouseDown = (event: MouseEvent<HTMLElement>) => {
    if (close !== undefined && event.button === 1) event.preventDefault();
  };
  const onAuxClick = (event: MouseEvent<HTMLElement>) => {
    if (close !== undefined && event.button === 1) close();
  };
  return (
    <Box
      component="span"
      onMouseDown={onMouseDown}
      onAuxClick={onAuxClick}
      sx={{ display: "flex", alignItems: "center", minWidth: 0, flex: tabProps.fullWidth === true && !vertical ? "1 1 0" : "0 0 auto" }}
    >
      <Tab
        {...tabProps}
        ref={tabRef}
        onKeyDown={onTabKeyDown}
        aria-keyshortcuts={close === undefined ? undefined : "Delete"}
        sx={vertical ? { flex: 1 } : undefined}
      />
      {close !== undefined && (
        <Box
          component="span"
          aria-hidden
          title={closeHint}
          data-testid={closeTestId}
          // The pointer's: it neither takes the focus nor picks the tab on the way to closing it.
          onMouseDown={(event) => event.preventDefault()}
          onClick={close}
          sx={{
            display: "inline-flex",
            flexShrink: 0,
            marginInlineStart: -0.5,
            marginInlineEnd: 0.5,
            borderRadius: 0.5,
            color: "text.secondary",
            cursor: "pointer",
            "&:hover": { bgcolor: "action.hover", color: "text.primary" },
          }}
        >
          <CloseRoundedIcon sx={{ fontSize: 16 }} />
        </Box>
      )}
    </Box>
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
