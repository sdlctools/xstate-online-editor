import { useMemo, useState, useSyncExternalStore } from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Collapse from "@mui/material/Collapse";
import Divider from "@mui/material/Divider";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import ExpandLessRounded from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import KeyboardDoubleArrowLeftRounded from "@mui/icons-material/KeyboardDoubleArrowLeftRounded";
import MoreVertRoundedIcon from "@mui/icons-material/MoreVertRounded";
import { Link as RouterLink, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { AnchoredMenu } from "../../design-system/components/menus";
import { NavRail, type NavRailItem } from "../../design-system/components/navigation";
import { IconAction } from "../../design-system/components/toolbars";
import { asAppLanguage, type AppLanguage } from "../../i18n";
import { InLanguage } from "../shared/InLanguage";
import { NavBranchesHost, navBranchesSnapshot, subscribeNavBranches } from "./navBranches";
import { allFolderIds, folderChain, folderPath, linkTo, navLabelOf, navTree, screensUnder, type NavTreeNode } from "./navTree";

/** Nesting step, in theme spacing units, plus the row's own base padding. */
const indentOf = (depth: number) => 2 + depth * 2;

type RowProps = {
  node: NavTreeNode;
  depth: number;
  /** Is this folder open? Only the one open chain is. */
  expanded: (id: string) => boolean;
  pathname: string;
  /** The address's query, for the screens whose links keep it (`NavTreeNode.keepSearch`). */
  search: string;
  onToggle: (id: string) => void;
};

/**
 * A folder's actions (`NavTreeNode.actions`: My projects' and the Local folder's New folder, Rename …): a ⋮ button
 * beside its row, named with the folder, opening a menu of them.
 */
function FolderActions({ node, name }: { node: NavTreeNode; name: string }) {
  const { t } = useTranslation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconAction label={t("nav.folderActions", { name })} popupOpen={anchor !== null} onClick={(event) => setAnchor(event.currentTarget)} testId={`nav-folder-actions-${node.id}`}>
        <MoreVertRoundedIcon fontSize="small" sx={{ color: "text.secondary" }} />
      </IconAction>
      <AnchoredMenu
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        entries={(node.actions ?? []).map((action) => ({ id: action.id, label: t(action.labelKey, { ...action.values }), onClick: action.onSelect }))}
        testId={`nav-folder-menu-${node.id}`}
      />
    </>
  );
}

/** One row, plus — for a folder — its collapsible body, recursively. */
function TreeRow({ node, depth, expanded, pathname, search, onToggle }: RowProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const Icon = node.icon;
  /*
    Chrome comes out of the catalogs; a node named by data
    carries its own `{ en, he }` instead, and is marked as English where it
    falls back to it (`InLanguage`).
  */
  const name = navLabelOf(node, (key) => t(key), asAppLanguage(i18n.language));
  const label = <InLanguage language={name.language}>{name.text}</InLanguage>;
  /*
    A logical inset, so depth reads as "further from the start of the line" in
    both directions: under RTL the sidebar sits on the right and the tree has to
    indent leftwards, which `paddingLeft` would not do.
  */
  const paddingInlineStart = indentOf(depth);

  if (node.kind === "screen") {
    // Exact match rather than a prefix test: a `startsWith` check would light up
    // a screen on every route nested under its path (and "/" on all of them).
    const isActive = pathname === node.to;
    const row = (
      <ListItemButton
        component={RouterLink}
        to={linkTo(node, search)}
        selected={isActive}
        aria-current={isActive ? "page" : undefined}
        sx={{ gap: 1, paddingInlineStart }}
      >
        <ListItemIcon
          sx={{
            minWidth: 0,
            color: isActive ? "primary.main" : "text.secondary",
          }}
        >
          <Icon fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary={label}
          slotProps={{
            primary: {
              sx: {
                fontWeight: isActive ? 700 : 500,
                color: isActive ? "text.primary" : "text.secondary",
              },
            },
          }}
        />
      </ListItemButton>
    );

    return (
      <ListItem disablePadding sx={{ mb: 0.5 }}>
        {/*
          A screen with a hint (a project's file that defines a machine) says it in a tooltip beside the row,
          towards the page, which is also the link's accessible description (`describeChild`): its name stays its
          label, the hint read after it.
        */}
        {node.hint === undefined ? (
          row
        ) : (
          <Tooltip title={t(node.hint.key, { ...node.hint.values })} describeChild placement={theme.direction === "rtl" ? "left" : "right"}>
            {row}
          </Tooltip>
        )}
      </ListItem>
    );
  }

  const open = expanded(node.id);
  const chevron = open ? (
    <ExpandLessRounded fontSize="small" sx={{ color: "text.secondary" }} />
  ) : (
    <ExpandMoreRounded fontSize="small" sx={{ color: "text.secondary" }} />
  );
  /*
    The folder's rows are a list of their own, nested in its item:
    a `ul` in the `li`, so the sidebar is a valid list at every depth and a
    screen reader counts each level's items (axe `listitem`).
  */
  const body = (
    <Collapse in={open} unmountOnExit>
      <List disablePadding dense>
        {/*
          A folder's line of words before its contents (the Local folder's "not answering", "no project yet"): a
          status, so a screen reader hears it change while the folder is open.
        */}
        {node.note !== undefined && (
          <ListItem disablePadding sx={{ mb: 0.5, paddingInlineStart: indentOf(depth + 1), paddingInlineEnd: 2 }}>
            <Typography variant="body2" role="status" sx={{ color: "text.secondary", py: 0.5 }} data-testid={`nav-folder-note-${node.id}`}>
              {t(node.note.key, { ...node.note.values })}
            </Typography>
          </ListItem>
        )}
        {(node.children ?? []).map((child) => (
          <TreeRow
            key={`${child.kind}:${child.id}`}
            node={child}
            depth={depth + 1}
            expanded={expanded}
            pathname={pathname}
            search={search}
            onToggle={onToggle}
          />
        ))}
      </List>
    </Collapse>
  );

  if (node.to !== undefined) {
    /*
      A destination folder: a page of its own as well as a
      grouping. Its name is a link to that page — being there opens the folder
      — and the chevron beside it is its own toggle, named with the folder.
    */
    const isActive = pathname === node.to;
    return (
      <ListItem disablePadding sx={{ mb: 0.5, display: "block" }}>
        <Box sx={{ display: "flex", alignItems: "center" }}>
          <ListItemButton
            component={RouterLink}
            to={linkTo(node, search)}
            selected={isActive}
            aria-current={isActive ? "page" : undefined}
            sx={{ gap: 1, paddingInlineStart, flexGrow: 1, minWidth: 0 }}
          >
            <ListItemIcon sx={{ minWidth: 0, color: isActive ? "primary.main" : "text.secondary" }}>
              <Icon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary={label} slotProps={{ primary: { sx: { fontWeight: 700, color: "text.primary" } } }} />
          </ListItemButton>
          <Box sx={{ flexShrink: 0, paddingInlineEnd: "11px", display: "flex" }}>
            {node.actions !== undefined && <FolderActions node={node} name={name.text} />}
            <IconAction
              label={t(open ? "nav.closeFolder" : "nav.openFolder", { name: name.text })}
              onClick={() => onToggle(node.id)}
              expanded={open}
              testId={`nav-folder-toggle-${node.id}`}
            >
              {chevron}
            </IconAction>
          </Box>
        </Box>
        {body}
      </ListItem>
    );
  }

  const toggleRow = (
    <ListItemButton
      onClick={() => onToggle(node.id)}
      aria-expanded={open}
      sx={{ gap: 1, paddingInlineStart, flexGrow: 1, minWidth: 0 }}
    >
      <ListItemIcon sx={{ minWidth: 0, color: "text.secondary" }}>
        <Icon fontSize="small" />
      </ListItemIcon>
      <ListItemText
        primary={label}
        slotProps={{
          primary: { sx: { fontWeight: 700, color: "text.primary" } },
        }}
      />
      {chevron}
    </ListItemButton>
  );

  return (
    <ListItem disablePadding sx={{ mb: 0.5, display: "block" }}>
      {/*
        A folder is a toggle, not a destination: it carries `aria-expanded` and
        deliberately stays out of the accessible link count, which belongs to
        the screens. A folder with a hint (the Local folder: where it is on
        disk) says it as a screen's does, a tooltip that is also its description.
      */}
      <Box sx={{ display: "flex", alignItems: "center" }}>
        {node.hint === undefined ? (
          toggleRow
        ) : (
          <Tooltip title={t(node.hint.key, { ...node.hint.values })} describeChild placement={theme.direction === "rtl" ? "left" : "right"}>
            {toggleRow}
          </Tooltip>
        )}
        {/* Beside the toggle, not in it: a button of its own, in line with the destination folders' chevrons. */}
        {node.actions !== undefined && (
          <Box sx={{ flexShrink: 0, paddingInlineEnd: "11px" }}>
            <FolderActions node={node} name={name.text} />
          </Box>
        )}
      </Box>
      {body}
    </ListItem>
  );
}

/**
 * The collapsed sidebar's entries, for the design system's `NavRail`: each
 * top-level node's icon, named by a tooltip. A screen is a link; a folder
 * opens a menu of every screen under it, each named with the sub-folders on
 * the way ("Reports / Monthly"), and is current while the reader is on one of
 * them.
 */
const railItemsOf = (nodes: readonly NavTreeNode[], pathname: string, search: string, t: TFunction, language: AppLanguage): NavRailItem[] =>
  nodes.map((node) => {
    const Icon = node.icon;
    const name = (of: NavTreeNode) => navLabelOf(of, (key) => t(key), language).text;
    const base = { id: node.id, label: name(node), icon: <Icon fontSize="small" /> };
    if (node.kind === "screen") {
      return { ...base, link: { component: RouterLink, to: linkTo(node, search) }, current: pathname === node.to };
    }
    const screens = screensUnder(node);
    // A destination folder is a page of its own: its menu starts with it.
    const own =
      node.to === undefined ? [] : [{ id: `folder:${node.id}`, label: name(node), link: { component: RouterLink, to: linkTo(node, search) }, selected: pathname === node.to }];
    // A folder's line of words (the Local folder's state) leads its menu, an entry that does nothing.
    const note = node.note === undefined ? [] : [{ id: `note:${node.id}`, label: t(node.note.key, { ...node.note.values }), disabled: true }];
    return {
      ...base,
      current: screens.some(({ screen }) => screen.to === pathname) || folderPath(pathname, [node]).length > 0,
      menu: [
        ...note,
        ...own,
        ...screens.map(({ screen, trail }) => ({
          id: screen.id,
          label: [...trail.map(name), name(screen)].join(" / "),
          link: { component: RouterLink, to: linkTo(screen, search) },
          selected: screen.to === pathname,
        })),
      ],
    };
  });

/**
 * The navigation as a folder tree: folder rows that expand to their sub-folders
 * and screens, screen rows that link to their route and mark themselves the
 * current page. **One chain is open at a time** — the ancestors of the active
 * screen — so the tree stays as short as the reader's place in it, and opening
 * a folder under a different parent shuts the one that was open. Nothing is
 * persisted: the open chain follows the route, and is re-derived on every
 * mount. `tree` is injectable so tests can exercise deeper nesting than the
 * shipped tree.
 *
 * **Collapsed**, it is a rail: each top-level entry's icon (`NavRail`), the
 * same two regions, the same landmark.
 */
function SidebarLinks({ tree: given, collapsed, expandAll = false }: { tree?: NavTreeNode[]; collapsed: boolean; expandAll?: boolean }) {
  const { pathname, search } = useLocation();
  const { t, i18n } = useTranslation();
  const language = asAppLanguage(i18n.language);

  /*
    `navTree()` is a walk over a few dozen nodes; memoising it keeps the
    identity stable — the open-chain state below is seeded from it. The
    branches made from data change while the page is open (a project of the
    reader's added or renamed): their snapshot is a dependency, so the tree is
    built anew then, and only then.
  */
  const branches = useSyncExternalStore(subscribeNavBranches, navBranchesSnapshot);
  const tree = useMemo(() => given ?? navTree(branches), [given, branches]);

  /*
    The single open chain, top down — the ancestors of one folder, never two
    branches at once. A chain rather than a set because a sub-folder cannot be
    open inside a shut parent, and a chain rather than a lone id because
    "collapse the others" has to spare the folders this one lives in.
  */
  const [openPath, setOpenPath] = useState<string[]>(() =>
    expandAll ? allFolderIds(tree) : folderPath(pathname, tree),
  );
  const [seenPathname, setSeenPathname] = useState(pathname);
  const [seenTree, setSeenTree] = useState(tree);

  /*
    Follow the route: the screen navigated to is what decides which chain is
    open, so arriving under a different parent shuts the previous one. Adjusted
    during render against the previous pathname — React's own answer to "reset
    state when a value changes", and unlike an effect it renders once rather
    than painting the old chain and then correcting it.

    A path that is no screen in the tree (the landing page, an item's own
    page) has no chain of its own and leaves the open one alone, rather than
    shutting the sidebar under a reader who is still inside that section.
  */
  if (seenPathname !== pathname) {
    setSeenPathname(pathname);
    // With every folder open there is no single chain to follow: leave them open.
    if (!expandAll) {
      const ancestors = folderPath(pathname, tree);
      if (ancestors.length > 0 && ancestors.join("\n") !== openPath.join("\n")) {
        setOpenPath(ancestors);
      }
    }
  }
  /*
    The tree made anew (a branch made from data changed: the reader's projects,
    which load after the first render): a route that had no chain before and
    has one now — a reload at one of those projects' addresses — opens it, and
    so does a route whose chain changed (its project moved to another folder),
    so the screen is never left inside a shut one. A route whose chain is the
    same keeps the reader's folders as they are.
  */
  if (seenTree !== tree) {
    setSeenTree(tree);
    if (!expandAll) {
      const ancestors = folderPath(pathname, tree);
      if (ancestors.length > 0 && ancestors.join("\n") !== folderPath(pathname, seenTree).join("\n")) setOpenPath(ancestors);
    }
  }

  const expanded = (id: string) => openPath.includes(id);

  /*
    Opening a folder opens the chain down to it and nothing else; clicking the
    open one shuts it and its descendants by truncating the chain above it.
  */
  const toggle = (id: string) =>
    setOpenPath((prev) => {
      // Every folder open: a folder toggles on its own, the rest stay as they are.
      if (expandAll) return prev.includes(id) ? prev.filter((open) => open !== id) : [...prev, id];
      return prev.includes(id) ? prev.slice(0, prev.indexOf(id)) : folderChain(id, tree);
    });

  /* Widened, a region is the folder tree; collapsed, the design system's rail of icons. */
  const regionOf = (nodes: NavTreeNode[]) =>
    collapsed ? (
      <NavRail items={railItemsOf(nodes, pathname, search, t, language)} testId="layout-sidebar-rail" />
    ) : (
      <List dense sx={{ p: 0 }}>
        {nodes.map((node) => (
          <TreeRow
            key={`${node.kind}:${node.id}`}
            node={node}
            depth={0}
            expanded={expanded}
            pathname={pathname}
            search={search}
            onToggle={toggle}
          />
        ))}
      </List>
    );

  /*
    A folder pinned to the foot (Settings) is the app's own chrome, so it sits
    apart: the screens scroll in the region above, and the foot never scrolls
    away. Opening a pinned folder grows the foot upwards and shrinks the
    region above, so its screens are always in view. One `nav` landmark for
    both, and one open chain across them.
  */
  const main = tree.filter((node) => !node.pinToBottom);
  const pinned = tree.filter((node) => node.pinToBottom);

  return (
    <Box
      component="nav"
      aria-label={t("nav.ariaLabel")}
      sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
    >
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>{regionOf(main)}</Box>
      {/* The branches' questions (a folder's New folder, Rename …), opened from the menus above. */}
      <NavBranchesHost />
      {pinned.length > 0 && (
        <>
          <Divider sx={{ my: 0.5 }} />
          <Box
            data-testid="layout-sidebar-pinned"
            sx={{ flexShrink: 0, maxHeight: "50%", overflowY: "auto" }}
          >
            {regionOf(pinned)}
          </Box>
        </>
      )}
    </Box>
  );
}

/**
 * **The sidebar's last row: collapse it, or widen it again.** `«` alone, at
 * the row's inline end — in line with the folders' expand arrows — pointing
 * at the edge the sidebar folds to; turned round on the rail (where it is
 * centred, as the rail's icons are) and mirrored with the page, so under RTL
 * it still points at that edge. A disclosure of the navigation above it
 * (`aria-expanded`), named by its tooltip.
 */
function CollapseToggle({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = t(collapsed ? "shell.expandNav" : "shell.collapseNav");
  // Pointing left collapses in LTR; the rail and RTL each turn it round once.
  const flipped = collapsed !== (theme.direction === "rtl");
  return (
    <Box
      sx={{
        display: "flex",
        flexShrink: 0,
        justifyContent: collapsed ? "center" : "flex-end",
        // A folder row's arrow sits 16px in from the row's end; this button's own padding is 5px of that.
        paddingInlineEnd: collapsed ? 0 : "11px",
      }}
    >
      {/* On the rail, its tooltip goes beside it, towards the body, as the rail's entries' do. */}
      <IconAction
        label={label}
        onClick={onToggle}
        expanded={!collapsed}
        tooltipPlacement={collapsed ? "end" : "top"}
        testId="layout-nav-toggle"
      >
        <KeyboardDoubleArrowLeftRounded fontSize="small" sx={{ transform: flipped ? "scaleX(-1)" : "none" }} />
      </IconAction>
    </Box>
  );
}

type SideBarProps = {
  tree?: NavTreeNode[];
  /** Narrowed to a rail of icons. */
  collapsed?: boolean;
  /** Every folder starts open, and each toggles on its own (a scoped sidebar: `handle.sidebarScope`). */
  expandAll?: boolean;
  /** Given, the sidebar ends in the control that collapses and widens it; absent (the drawer), it has none. */
  onToggleCollapsed?: () => void;
};

/*
  The rail is a plain box: its one landmark is the `nav` inside — a
  complementary `aside` around it would announce the sidebar twice.
*/
const SideBar = ({ tree, collapsed = false, expandAll = false, onToggleCollapsed }: SideBarProps) => (
  <Box
    data-testid="layout-sidebar"
    data-collapsed={collapsed ? "" : undefined}
    sx={{
      p: 1,
      display: "flex",
      flexDirection: "column",
      flexGrow: 1,
      // The nav divides the height itself: the screens scroll, the pinned foot
      // stays (`SidebarLinks`).
      minHeight: 0,
      overflow: "hidden",
      bgcolor: "background.sunken",
      // A logical border, so it sits between the rail and the body in both
      // directions — under RTL the sidebar is on the right and this flips with
      // it, which `borderRight` would not.
      borderInlineEnd: "1px solid",
      borderColor: "divider",
    }}
  >
    <SidebarLinks tree={tree} collapsed={collapsed} expandAll={expandAll} />
    {onToggleCollapsed !== undefined && (
      <>
        <Divider sx={{ my: 0.5 }} />
        <CollapseToggle collapsed={collapsed} onToggle={onToggleCollapsed} />
      </>
    )}
  </Box>
);

export default SideBar;
