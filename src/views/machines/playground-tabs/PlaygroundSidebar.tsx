import { useMemo, useState, type ReactNode } from "react";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import DataObjectRoundedIcon from "@mui/icons-material/DataObjectRounded";
import ExpandLessRoundedIcon from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import KeyboardDoubleArrowLeftRounded from "@mui/icons-material/KeyboardDoubleArrowLeftRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";
import { useTheme, type SxProps, type Theme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { NavRail } from "../../../design-system/components/navigation";
import { IconAction, PopoverIconAction } from "../../../design-system/components/toolbars";
import { TreeView, type TreeNode } from "../../../design-system/patterns/trees";
import type { ControlsInput } from "./controlsModel";
import ControlsSection, { ControlsEvents, ControlsHistory, ControlsState, ControlsSummary, type RenderEvents } from "./ControlsSection";
import {
  EXAMPLE_FOLDERS,
  exampleTitleOf,
  exampleTrailOf,
  exampleTree,
  folderIdsOf,
  type ExampleEntry,
  type ExampleTreeNode,
} from "./exampleTree";

/** The rail's width, in pixels, as the shell's own; opened, the sidebar fills the pane its caller gives it (`SplitPanes`). */
export const RAIL_WIDTH_PX = 56;
/** The rail's Controls popover, in pixels. */
const RAIL_POPOVER_WIDTH_PX = 260;

/**
 * One of the sidebar's sections: a header (its heading, the chevron at its end; a click anywhere on it folds or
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
  bodySx,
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
  bodySx?: SxProps<Theme>;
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
      {open && <Box sx={[{ minHeight: 0, overflowY: "auto", px: 1, pb: 1 }, ...(Array.isArray(bodySx) ? bodySx : [bodySx])]}>{children}</Box>}
    </Box>
  );
}

/**
 * **The Playground's sidebar**, at the work area's inline end (on the left in Hebrew), two sections stacked:
 * **Controls** on top (the state, the actor's status, the events, the payload, Back and Reset — `ControlsSection`),
 * keeping its natural height up to half the sidebar, and **Examples** under it, the examples as a folder tree
 * (`TreeView`) scrolling on its own — folders open and close, an example loads when picked, the one the code still
 * equals marked. Each section folds to its header; Controls folded still says the state, the status and how many
 * events the actor can take. Like the shell's sidebar the whole of it narrows to a rail: a Controls icon (a popover
 * with the events, Back and Reset, so the machine can still be driven) and an Examples icon (a menu of every example,
 * `NavRail`), above the toggle that widens it again — the last row, `»` pointing at the edge it folds to. The
 * sections' folds and the open folders are its own state, kept while it is a rail; whether it is a rail is the
 * caller's (the address), and so is its width: it fills the pane it is given (`RAIL_WIDTH_PX` as a rail). A page may
 * draw the controls' events its own way, in both places (`renderEvents`, Runtime v2's groups).
 */
export default function PlaygroundSidebar({
  controls,
  entries,
  currentId,
  onPick,
  collapsed,
  onToggleCollapsed,
  renderEvents,
}: {
  controls: ControlsInput;
  entries: readonly ExampleEntry[];
  /** The example the code still equals, if any. */
  currentId: string | undefined;
  onPick: (entry: ExampleEntry) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** The events part of the controls, open and in the rail's popover; `ControlsEvents` when not given. */
  renderEvents?: RenderEvents;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const tree = useMemo(() => exampleTree(entries), [entries]);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(folderIdsOf(tree)));
  const [controlsOpen, setControlsOpen] = useState(true);
  const [examplesOpen, setExamplesOpen] = useState(true);
  const byId = useMemo(() => new Map(entries.map((entry) => [entry.id, entry])), [entries]);

  const toggleFolder = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const nodesOf = (nodes: readonly ExampleTreeNode[]): TreeNode[] =>
    nodes.map((node) =>
      node.kind === "folder"
        ? { id: node.id, label: t(EXAMPLE_FOLDERS[node.folder]), icon: <FolderRoundedIcon fontSize="small" />, children: nodesOf(node.children) }
        : {
            id: node.id,
            label: exampleTitleOf(node.entry, t),
            icon: <DataObjectRoundedIcon fontSize="small" />,
            // A Settle machine's title is data, in whatever language it was written.
            dir: node.entry.title !== undefined ? "auto" : undefined,
          },
    );

  const controlsLabel = t("machines.playgroundTabs.controls.label");
  const examplesLabel = t("machines.playgroundTabs.examples.label");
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
          <Box sx={{ display: "flex", justifyContent: "center", mb: 0.5 }}>
            <PopoverIconAction label={controlsLabel} icon={<TuneRoundedIcon fontSize="small" />} width={RAIL_POPOVER_WIDTH_PX} testId="playground-tabs-rail-controls">
              {() => (
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, p: 1.5 }}>
                  <Typography variant="subtitle2" component="h2">
                    {controlsLabel}
                  </Typography>
                  <ControlsState controls={controls} />
                  {renderEvents === undefined ? <ControlsEvents controls={controls} testId="playground-tabs-rail-events" /> : renderEvents("playground-tabs-rail-events")}
                  <ControlsHistory controls={controls} />
                </Box>
              )}
            </PopoverIconAction>
          </Box>
          <NavRail
            items={[
              {
                id: "examples",
                label: examplesLabel,
                icon: <AccountTreeRoundedIcon fontSize="small" />,
                current: currentId !== undefined,
                menu: entries.map((entry) => ({ id: entry.id, label: exampleTrailOf(entry, t), selected: entry.id === currentId, onClick: () => onPick(entry) })),
              },
            ]}
            testId="playground-tabs-examples-rail"
          />
        </Box>
      ) : (
        <>
          <SidebarSection
            id="controls"
            title={controlsLabel}
            open={controlsOpen}
            onToggle={() => setControlsOpen(!controlsOpen)}
            collapseLabel={t("machines.playgroundTabs.controls.collapse")}
            expandLabel={t("machines.playgroundTabs.controls.expand")}
            summary={<ControlsSummary controls={controls} />}
            // Its natural height, scrolling only past half the sidebar while Examples is open under it.
            sx={{ flex: "0 1 auto", maxHeight: examplesOpen ? "50%" : "none" }}
          >
            <ControlsSection controls={controls} renderEvents={renderEvents} />
          </SidebarSection>
          <Divider sx={{ my: 0.5 }} />
          <SidebarSection
            id="examples"
            title={examplesLabel}
            open={examplesOpen}
            onToggle={() => setExamplesOpen(!examplesOpen)}
            collapseLabel={t("machines.playgroundTabs.examples.collapse")}
            expandLabel={t("machines.playgroundTabs.examples.expand")}
            sx={{ flex: examplesOpen ? "1 1 0" : "0 0 auto" }}
            bodySx={{ flex: 1, px: 0 }}
          >
            <TreeView
              nodes={nodesOf(tree)}
              open={open}
              onToggle={toggleFolder}
              activeId={currentId}
              onSelect={(node) => {
                const entry = byId.get(node.id);
                if (entry !== undefined) onPick(entry);
              }}
              ariaLabel={t("machines.playgroundTabs.examples.treeLabel")}
              hint={t("machines.playgroundTabs.examples.hint")}
              wrapLabels
              testId="playground-tabs-examples-tree"
            />
          </SidebarSection>
          {!examplesOpen && <Box sx={{ flex: 1 }} />}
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
