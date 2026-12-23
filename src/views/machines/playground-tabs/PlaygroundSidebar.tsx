import { useState, type ReactNode } from "react";
import LanRoundedIcon from "@mui/icons-material/LanRounded";
import ExpandLessRoundedIcon from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import KeyboardDoubleArrowLeftRounded from "@mui/icons-material/KeyboardDoubleArrowLeftRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";
import { useTheme, type SxProps, type Theme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { IconAction, PopoverIconAction } from "../../../design-system/components/toolbars";
import type { ControlsInput } from "./controlsModel";
import ControlsSection, { ControlsEvents, ControlsHistory, ControlsState, ControlsSummary, type RenderEvents, type RenderStart } from "./ControlsSection";

/** The rail's width, in pixels, as the shell's own; opened, the sidebar fills the pane its caller gives it (`SplitPanes`). */
export const RAIL_WIDTH_PX = 56;
/** The rail's Controls popover, in pixels. */
const RAIL_POPOVER_WIDTH_PX = 260;
/** The same with what the machine starts with in it: room for three choices side by side. */
const RAIL_START_POPOVER_WIDTH_PX = 334;
/** The rail's Actor popover, in pixels: room for the picker's names and states. */
const RAIL_ACTOR_POPOVER_WIDTH_PX = 320;

/**
 * The sidebar's section: a header (its heading, the chevron at its end; a click anywhere on it folds or
 * unfolds the section, the chevron being the keyboard's and the screen reader's way, `aria-expanded`), what it
 * shows folded under the heading (`summary`), and its body while open.
 */
function SidebarSection({
  id,
  title,
  open,
  onToggle,
  collapseLabel,
  expandLabel,
  summary,
  sx,
  children,
}: {
  id: string;
  title: string;
  open: boolean;
  onToggle: () => void;
  collapseLabel: string;
  expandLabel: string;
  summary?: ReactNode;
  sx?: SxProps<Theme>;
  children: ReactNode;
}) {
  const headingId = `playground-tabs-${id}-heading`;
  return (
    <Box
      component="section"
      aria-labelledby={headingId}
      data-testid={`playground-tabs-${id}`}
      data-open={open ? "" : undefined}
      sx={[{ display: "flex", flexDirection: "column", minHeight: 0 }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {/* The header's click is a pointer's shortcut; the chevron is the control. */}
      <Box onClick={onToggle} sx={{ flexShrink: 0, cursor: "pointer", px: 1, py: 0.25 }} data-testid={`playground-tabs-${id}-header`}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 36 }}>
          <Typography variant="subtitle2" component="h2" id={headingId} sx={{ flex: 1, minWidth: 0 }}>
            {title}
          </Typography>
          <IconAction
            label={open ? collapseLabel : expandLabel}
            expanded={open}
            onClick={(event) => {
              event.stopPropagation();
              onToggle();
            }}
            testId={`playground-tabs-${id}-toggle`}
          >
            {open ? <ExpandLessRoundedIcon fontSize="small" /> : <ExpandMoreRoundedIcon fontSize="small" />}
          </IconAction>
        </Box>
        {!open && summary !== undefined && <Box sx={{ pb: 0.75 }}>{summary}</Box>}
      </Box>
      {open && <Box sx={{ minHeight: 0, overflowY: "auto", px: 1, pb: 1 }}>{children}</Box>}
    </Box>
  );
}

/**
 * **The Playground's sidebar**, at the work area's inline end (on the left in Hebrew): first, when the page gives one,
 * the **actor picker** (`renderActor`: Runtime v2's Actor select — the controls below act on the actor picked), then
 * the **Controls** (the state, the actor's status, the events, the payload, Back and Reset — `ControlsSection`),
 * scrolling past the sidebar's height. The section folds to its header, and folded still says the state, the status
 * and how many events the actor can take. Like the shell's sidebar the whole of it narrows to a rail: an Actor icon
 * (a popover with the picker), a Controls icon (a popover with the events, Back and Reset, so the machine can still
 * be driven), above the toggle that widens it again — the last row, `»` pointing at the edge it folds to. The section's fold is its own state, kept while it is a rail; whether it is a rail
 * is the caller's (the address), and so is its width: it fills the pane it is given (`RAIL_WIDTH_PX` as a rail). A
 * page may draw the controls' events its own way, in both places (`renderEvents`, Runtime v2's groups). The projects
 * are the shell's sidebar's (`projects/projectNav.ts`).
 */
export default function PlaygroundSidebar({
  controls,
  collapsed,
  onToggleCollapsed,
  renderEvents,
  renderActor,
  renderStart,
}: {
  controls: ControlsInput;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /**
   * The actor picker, first in the sidebar and in the rail's Actor popover, given the test id of the place
   * (`playground-tabs-actor-field`, `playground-tabs-rail-actor-field`); none when not given (or `null`).
   */
  renderActor?: (testId: string) => ReactNode;
  /** The events part of the controls, open and in the rail's popover; `ControlsEvents` when not given. */
  renderEvents?: RenderEvents;
  /** What the machine starts with, in the controls, open and in the rail's popover; none when not given. */
  renderStart?: RenderStart;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [controlsOpen, setControlsOpen] = useState(true);

  const controlsLabel = t("machines.playgroundTabs.controls.label");
  const railStart = renderStart?.("playground-tabs-rail-start");
  const actorPicker = renderActor?.("playground-tabs-actor-field") ?? null;
  // `«` collapses towards the inline start; this sidebar folds to the inline end, so it is turned round while open — and once more under RTL.
  const flipped = !collapsed !== (theme.direction === "rtl");

  return (
    <Box
      component="section"
      aria-label={t("machines.playgroundTabs.sidebar.label")}
      data-testid="playground-tabs-sidebar"
      data-collapsed={collapsed ? "" : undefined}
      sx={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        overflow: "hidden",
        p: 1,
        bgcolor: "background.sunken",
        // Opened, the resize separator beside it is its border.
        borderInlineStart: collapsed ? "1px solid" : "none",
        borderColor: "divider",
      }}
    >
      {collapsed ? (
        <Box sx={{ flex: 1, minHeight: 0 }}>
          {renderActor !== undefined && (
            <Box sx={{ display: "flex", justifyContent: "center", mb: 0.5 }}>
              <PopoverIconAction
                label={t("machines.runtimeV1.actor.label")}
                icon={<LanRoundedIcon fontSize="small" />}
                width={RAIL_ACTOR_POPOVER_WIDTH_PX}
                testId="playground-tabs-rail-actor"
              >
                {() => <Box sx={{ p: 1.5, pt: 2 }}>{renderActor("playground-tabs-rail-actor-field")}</Box>}
              </PopoverIconAction>
            </Box>
          )}
          <Box sx={{ display: "flex", justifyContent: "center", mb: 0.5 }}>
            <PopoverIconAction label={controlsLabel} icon={<TuneRoundedIcon fontSize="small" />} width={railStart ? RAIL_START_POPOVER_WIDTH_PX : RAIL_POPOVER_WIDTH_PX} testId="playground-tabs-rail-controls">
              {() => (
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, p: 1.5 }}>
                  <Typography variant="subtitle2" component="h2">
                    {controlsLabel}
                  </Typography>
                  <ControlsState controls={controls} />
                  {railStart}
                  {renderEvents === undefined ? <ControlsEvents controls={controls} testId="playground-tabs-rail-events" /> : renderEvents("playground-tabs-rail-events")}
                  <ControlsHistory controls={controls} />
                </Box>
              )}
            </PopoverIconAction>
          </Box>
        </Box>
      ) : (
        <>
          {actorPicker !== null && (
            <>
              <Box sx={{ flexShrink: 0, px: 1, pt: 1, pb: 1 }} data-testid="playground-tabs-actor">
                {actorPicker}
              </Box>
              <Divider sx={{ mb: 0.5 }} />
            </>
          )}
          <SidebarSection
            id="controls"
            title={controlsLabel}
            open={controlsOpen}
            onToggle={() => setControlsOpen(!controlsOpen)}
            collapseLabel={t("machines.playgroundTabs.controls.collapse")}
            expandLabel={t("machines.playgroundTabs.controls.expand")}
            summary={<ControlsSummary controls={controls} />}
            // Its natural height, scrolling past the sidebar's.
            sx={{ flex: "0 1 auto" }}
          >
            <ControlsSection controls={controls} renderEvents={renderEvents} renderStart={renderStart} />
          </SidebarSection>
          {/* The rest of the height, so the toggle stays at the foot. */}
          <Box sx={{ flex: 1 }} />
        </>
      )}
      <Divider sx={{ my: 0.5 }} />
      <Box sx={{ display: "flex", flexShrink: 0, justifyContent: collapsed ? "center" : "flex-end", paddingInlineEnd: collapsed ? 0 : "11px" }}>
        <IconAction
          label={t(collapsed ? "machines.playgroundTabs.sidebar.expand" : "machines.playgroundTabs.sidebar.collapse")}
          onClick={onToggleCollapsed}
          expanded={!collapsed}
          tooltipPlacement={collapsed ? "start" : "top"}
          testId="playground-tabs-sidebar-toggle"
        >
          <KeyboardDoubleArrowLeftRounded fontSize="small" sx={{ transform: flipped ? "scaleX(-1)" : "none" }} />
        </IconAction>
      </Box>
    </Box>
  );
}
