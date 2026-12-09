import type { ReactNode } from "react";
import Box from "@mui/material/Box";

import type { LinkTarget } from "../../link";
import IconAction from "../../toolbars/IconAction/IconAction";

/** One link: its icon, its name (the place it opens, "GitHub"), where it goes. */
export type IconLinkRowItem = { id: string; icon: ReactNode; label: string; link: LinkTarget };

export type IconLinkRowProps = {
  items: readonly IconLinkRowItem[];
  /** The row's accessible name ("Elsewhere", "Follow us"). */
  ariaLabel: string;
  /** The row's test id; a link `<testId>-<id>`. */
  testId: string;
};

/**
 * **A row of icon links, spread evenly** — the links out of the app at a
 * drawer's foot (a code host, a chat, a video channel, the docs): a named
 * `nav` of `IconAction` links, each named by its tooltip.
 */
function IconLinkRow({ items, ariaLabel, testId }: IconLinkRowProps) {
  return (
    <Box component="nav" aria-label={ariaLabel} data-testid={testId} sx={{ display: "flex", justifyContent: "space-evenly", gap: 1 }}>
      {items.map((item) => (
        <IconAction key={item.id} label={item.label} link={item.link} testId={`${testId}-${item.id}`}>
          {item.icon}
        </IconAction>
      ))}
    </Box>
  );
}

export default IconLinkRow;
