import type { ReactNode } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import CopyrightIcon from "@mui/icons-material/Copyright";

import type { VisibleLabel } from "../../a11y";
import { linkProps, type LinkTarget } from "../../link";

/** One small link under the footer's line — a page, or a dialog the host opens. */
export type SidebarFooterLink = { id: string; label: VisibleLabel; link?: LinkTarget; onClick?: () => void };

export type SidebarFooterProps = {
  /** The footer's line ("Acme © 2026"). */
  title: VisibleLabel;
  links: readonly SidebarFooterLink[];
  /** The links' accessible name ("Legal"). */
  linksLabel: string;
  /** In the badge; © by default. */
  icon?: ReactNode;
  /** The card's test id; a link `<testId>-link-<id>`. */
  testId: string;
};

/**
 * **The foot of a sidebar: who made the app, and its small print** — an
 * outlined card with a © badge, a line ("Acme © 2026") and, under it, small
 * links in a named `nav` (Cookies · Privacy · Terms). A link that goes
 * somewhere is a link; one that opens a dialog is a button that looks like a
 * link.
 */
function SidebarFooter({ title, links, linksLabel, icon = <CopyrightIcon />, testId }: SidebarFooterProps) {
  return (
    <Paper variant="outlined" data-testid={testId} sx={{ display: "flex", alignItems: "center", gap: 1, p: 1.5, m: 0.5 }}>
      <Avatar aria-hidden sx={{ width: 36, height: 36, bgcolor: "action.active", color: "background.paper" }}>
        {icon}
      </Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" dir="auto" sx={{ fontWeight: 500 }}>
          {title}
        </Typography>
        <Box component="nav" aria-label={linksLabel} sx={{ display: "flex", flexWrap: "wrap", columnGap: 1 }}>
          {links.map((item) => (
            <Link
              key={item.id}
              variant="caption"
              color="text.secondary"
              underline="hover"
              data-testid={`${testId}-link-${item.id}`}
              onClick={item.onClick}
              {...(item.link === undefined ? { component: "button", type: "button" } : linkProps(item.link))}
              sx={{ whiteSpace: "nowrap", verticalAlign: "baseline" }}
            >
              {item.label}
            </Link>
          ))}
        </Box>
      </Box>
    </Paper>
  );
}

export default SidebarFooter;
