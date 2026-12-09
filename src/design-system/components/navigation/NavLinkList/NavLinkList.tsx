import { useId, type ReactNode } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemAvatar from "@mui/material/ListItemAvatar";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import ChevronIcon from "@mui/icons-material/ArrowForwardIos";

import { visuallyHidden, type VisibleLabel } from "../../a11y";
import { linkProps, type LinkTarget } from "../../link";

/** One row: an icon (or a picture) in a small round badge, a title, a caption, where it goes. */
export type NavLinkItem = {
  id: string;
  title: VisibleLabel;
  caption?: ReactNode;
  /** The badge's icon; or `image`, a picture's address (a collection's thumbnail). */
  icon?: ReactNode;
  image?: string;
  /** Before the chevron: a count, or a few words in chips ("github", 0, 1). */
  badge?: ReactNode;
  link?: LinkTarget;
  onClick?: () => void;
  /** The row for where the reader is (`aria-current="page"`). */
  current?: boolean;
  disabled?: boolean;
};

export type NavLinkListProps = {
  /** The list's heading, over it, and its name ("Reports", "Collections"). */
  heading: VisibleLabel;
  /** The heading's level — `2` (the default) under a screen's `h1`, deeper inside a section of its own. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** The heading is read, not shown — where a panel's own header over the list says it. */
  hideHeading?: boolean;
  /**
   * Each row on its own outlined paper, with a larger filled badge — a
   * signed-in sidebar's sections — rather than flat rows with a small outlined
   * one. The current row is outlined in the primary colour, its inline-start
   * edge thickened, not only filled differently (WCAG 1.4.11).
   */
  framed?: boolean;
  items: readonly NavLinkItem[];
  /** The list's test id; a row `<testId>-item-<id>`. */
  testId: string;
};

const framedBadgeSx = { width: 36, height: 36, "& .MuiSvgIcon-root": { fontSize: "1.25rem" } } as const;

const badgeSx = {
  width: 28,
  height: 28,
  bgcolor: "background.paper",
  color: "text.secondary",
  border: "1px solid",
  borderColor: "divider",
  "& .MuiSvgIcon-root": { fontSize: "1rem" },
} as const;

/**
 * **A headed list of places, each a row with a badge, a title, a caption
 * and a chevron** — a side panel's index (Reports — Monthly / totals by
 * month ›, …; with a picture in the badge for a collection); framed, each
 * row an outlined paper with a count or chips before the chevron
 * (Integrations / Third-party services  github ›). The chevron points the
 * way the text runs, so it turns under RTL.
 */
function NavLinkList({ heading, headingLevel = 2, hideHeading = false, framed = false, items, testId }: NavLinkListProps) {
  const { direction } = useTheme();
  const headingId = useId();
  return (
    <Box data-testid={testId} sx={{ p: 1 }}>
      {/* Over the list, not in it: a list holds only its rows. */}
      <Typography
        id={headingId}
        variant="caption"
        component={`h${headingLevel}`}
        data-testid={`${testId}-heading`}
        sx={hideHeading ? visuallyHidden : { display: "block", px: 2, m: 0, lineHeight: 2.5, color: "text.secondary", fontWeight: 500 }}
      >
        {heading}
      </Typography>
      <List aria-labelledby={headingId} disablePadding sx={framed ? { display: "flex", flexDirection: "column", gap: 1 } : undefined}>
        {items.map((item) => {
          const current = item.current === true;
          return (
            <ListItem
              key={item.id}
              disablePadding
              data-current={framed && current ? "" : undefined}
              sx={
                framed
                  ? {
                      border: "1px solid",
                      borderColor: current ? "primary.main" : "divider",
                      // The marker: a thick edge at the line's start, besides the outline's colour.
                      borderInlineStartWidth: current ? 4 : 1,
                      borderRadius: 1,
                      overflow: "hidden",
                      bgcolor: current ? "background.paper" : "background.default",
                    }
                  : undefined
              }
            >
              <ListItemButton
                disabled={item.disabled}
                selected={current}
                aria-current={current ? "page" : undefined}
                onClick={item.onClick}
                data-testid={`${testId}-item-${item.id}`}
                sx={framed ? { py: 1.5, gap: 1.5, "&.Mui-selected": { bgcolor: "background.paper" } } : { borderRadius: 1, py: 0.5, gap: 1.5 }}
                {...linkProps(item.link)}
              >
                <ListItemAvatar sx={{ minWidth: 0 }}>
                  <Avatar aria-hidden src={item.image} alt="" sx={framed ? framedBadgeSx : badgeSx}>
                    {item.icon}
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={item.title}
                  secondary={item.caption}
                  sx={{ my: 0.25 }}
                  slotProps={{ primary: { variant: "body2", dir: "auto", sx: { fontWeight: 500 } }, secondary: { variant: "caption", dir: "auto" } }}
                />
                {item.badge === undefined ? null : (
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, flexShrink: 0 }}>{item.badge}</Box>
                )}
                <ChevronIcon
                  aria-hidden
                  sx={{
                    fontSize: framed ? "1.25rem" : "0.875rem",
                    color: framed ? "text.primary" : "text.secondary",
                    ...(direction === "rtl" ? { transform: "scaleX(-1)" } : {}),
                  }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Box>
  );
}

export default NavLinkList;
