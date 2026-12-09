import { useState, type ReactNode } from "react";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import Tooltip from "@mui/material/Tooltip";
import { useTheme } from "@mui/material/styles";

import { linkProps, type LinkTarget } from "../../link";
import { AnchoredMenu, type AnchoredMenuEntry } from "../../menus";

/**
 * One entry of the rail: its icon, named by its label (the tooltip and the
 * accessible name). A place is a link; a group of places opens a menu of
 * them.
 */
export type NavRailItem = {
  id: string;
  label: string;
  /** The icon, `fontSize="small"`: on a rail it is all there is, so each entry needs its own. */
  icon: ReactNode;
  /** The reader is here: on the link's page, or on one of the menu's. */
  current?: boolean;
} & ({ link: LinkTarget; menu?: undefined } | { menu: readonly AnchoredMenuEntry[]; link?: undefined });

export type NavRailProps = {
  items: readonly NavRailItem[];
  /** The list's test id; an entry is `<testId>-<id>`, a menu `<testId>-menu-<id>`. */
  testId: string;
};

/** One entry; a menu's open state is its own. */
function RailEntry({ item, testId }: { item: NavRailItem; testId: string }) {
  const { direction } = useTheme();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // Beside the rail, towards the body: the rail is at the inline start.
  const placement = direction === "rtl" ? "left" : "right";
  const current = item.current === true;
  const sx = { justifyContent: "center", px: 0, minHeight: 36, borderRadius: 1 };
  const icon = <ListItemIcon sx={{ minWidth: 0, color: current ? "primary.main" : "text.secondary" }}>{item.icon}</ListItemIcon>;
  return (
    <ListItem disablePadding sx={{ mb: 0.5 }}>
      {/* No tooltip while its menu is open: the menu says the rest. */}
      <Tooltip title={anchor === null ? item.label : ""} placement={placement}>
        {item.menu === undefined ? (
          <ListItemButton
            {...linkProps(item.link)}
            selected={current}
            aria-current={current ? "page" : undefined}
            aria-label={item.label}
            data-testid={`${testId}-${item.id}`}
            sx={sx}
          >
            {icon}
          </ListItemButton>
        ) : (
          <ListItemButton
            onClick={(event) => setAnchor(event.currentTarget)}
            selected={current}
            aria-label={item.label}
            aria-haspopup="menu"
            aria-expanded={anchor !== null}
            data-testid={`${testId}-${item.id}`}
            sx={sx}
          >
            {icon}
          </ListItemButton>
        )}
      </Tooltip>
      {item.menu !== undefined && (
        <AnchoredMenu anchorEl={anchor} onClose={() => setAnchor(null)} entries={item.menu} testId={`${testId}-menu-${item.id}`} />
      )}
    </ListItem>
  );
}

/**
 * **A rail of navigation**: a narrowed sidebar's entries, each its icon
 * alone, named by a tooltip beside the rail (towards the body, mirrored under
 * RTL). A place is a link, marked `aria-current` and in the primary colour
 * where the reader is; a group of places (a folder) opens a menu of every
 * place under it, and shows as current while the reader is on one of them.
 * The landmark around it (a `nav`) is the host's.
 */
function NavRail({ items, testId }: NavRailProps) {
  return (
    <List dense data-testid={testId} sx={{ p: 0 }}>
      {items.map((item) => (
        <RailEntry key={item.id} item={item} testId={testId} />
      ))}
    </List>
  );
}

export default NavRail;
