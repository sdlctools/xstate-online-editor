import { useMemo, useState } from "react";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import DataObjectRoundedIcon from "@mui/icons-material/DataObjectRounded";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import KeyboardDoubleArrowLeftRounded from "@mui/icons-material/KeyboardDoubleArrowLeftRounded";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { NavRail } from "../../../design-system/components/navigation";
import { IconAction } from "../../../design-system/components/toolbars";
import { TreeView, type TreeNode } from "../../../design-system/patterns/trees";
import {
  EXAMPLE_FOLDERS,
  exampleTitleOf,
  exampleTrailOf,
  exampleTree,
  folderIdsOf,
  type ExampleEntry,
  type ExampleTreeNode,
} from "./exampleTree";

/** The sidebar's widths, in pixels: as the shell's own sidebar, a little narrower opened. */
const WIDTH_PX = 260;
const RAIL_WIDTH_PX = 56;

/**
 * **The Examples sidebar**, at the work area's inline end (on the left in Hebrew): the examples as a folder tree
 * (`TreeView`) — folders open and close, an example loads when picked, the one the code still equals marked. Like the
 * shell's sidebar it narrows to a rail: the Examples icon (a menu of every example, `NavRail`) above the toggle that
 * widens it again; the toggle is the last row, `»` pointing at the edge it folds to. Which folders are open is its
 * own state, kept while it is a rail; whether it is a rail is the caller's (the address).
 */
export default function ExamplesSidebar({
  entries,
  currentId,
  onPick,
  collapsed,
  onToggleCollapsed,
}: {
  entries: readonly ExampleEntry[];
  /** The example the code still equals, if any. */
  currentId: string | undefined;
  onPick: (entry: ExampleEntry) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const tree = useMemo(() => exampleTree(entries), [entries]);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(folderIdsOf(tree)));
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

  const label = t("machines.playgroundTabs.examples.label");
  // `«` collapses towards the inline start; this sidebar folds to the inline end, so it is turned round while open — and once more under RTL.
  const flipped = !collapsed !== (theme.direction === "rtl");

  return (
    <Box
      component="section"
      aria-label={label}
      data-testid="playground-tabs-examples"
      data-collapsed={collapsed ? "" : undefined}
      sx={{
        width: `${collapsed ? RAIL_WIDTH_PX : WIDTH_PX}px`,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        overflow: "hidden",
        p: 1,
        bgcolor: "background.sunken",
        borderInlineStart: "1px solid",
        borderColor: "divider",
        transition: theme.transitions.create("width", { duration: theme.transitions.duration.shorter }),
      }}
    >
      {collapsed ? (
        <Box sx={{ flex: 1, minHeight: 0 }}>
          <NavRail
            items={[
              {
                id: "examples",
                label,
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
          <Typography variant="subtitle2" component="h2" sx={{ px: 1, py: 0.75, flexShrink: 0 }}>
            {label}
          </Typography>
          <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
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
          </Box>
        </>
      )}
      <Divider sx={{ my: 0.5 }} />
      <Box sx={{ display: "flex", flexShrink: 0, justifyContent: collapsed ? "center" : "flex-end", paddingInlineEnd: collapsed ? 0 : "11px" }}>
        <IconAction
          label={t(collapsed ? "machines.playgroundTabs.examples.expand" : "machines.playgroundTabs.examples.collapse")}
          onClick={onToggleCollapsed}
          expanded={!collapsed}
          tooltipPlacement={collapsed ? "start" : "top"}
          testId="playground-tabs-examples-toggle"
        >
          <KeyboardDoubleArrowLeftRounded fontSize="small" sx={{ transform: flipped ? "scaleX(-1)" : "none" }} />
        </IconAction>
      </Box>
    </Box>
  );
}
