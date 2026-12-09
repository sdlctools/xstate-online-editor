import type { ReactNode } from "react";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";

/** The icons' colour: the success colour (what is in), the primary, or the muted text. */
export type IconListTone = "success" | "primary" | "neutral";

/**
 * One line: its key (stable, for its test id), its words, its own icon where
 * it is not the list's, and — for a feature with a sentence about it — a
 * description under the words, in the muted text.
 */
export type IconListItem = { id: string; label: ReactNode; description?: ReactNode; icon?: ReactNode };

export type IconListProps = {
  items: readonly IconListItem[];
  /** Every line's icon, unless the line brings its own (a tick: what is included). */
  icon?: ReactNode;
  /** The icons' colour. Default `neutral`. */
  tone?: IconListTone;
  /** The list's accessible name: the words of the heading over it, so the list is read as that heading's. */
  ariaLabel: string;
  /** The list's test id; a line is `<testId>-<id>`. */
  testId: string;
};

const TONE: Record<IconListTone, string> = { success: "success.main", primary: "primary.main", neutral: "text.secondary" };

/**
 * **A list of short lines, each after an icon** — what is included (a tick
 * in the success colour before each), what a plan gives: words to read, not
 * places to go (links) nor facts by name (`KeyValueList`).
 * The icons are decoration; the list is named, each line a list item.
 */
function IconList({ items, icon, tone = "neutral", ariaLabel, testId }: IconListProps) {
  return (
    <List aria-label={ariaLabel} data-testid={testId} disablePadding>
      {items.map((item) => (
        <ListItem
          key={item.id}
          disableGutters
          data-testid={`${testId}-${item.id}`}
          sx={item.description === undefined ? undefined : { alignItems: "flex-start" }}
        >
          <ListItemIcon aria-hidden="true" sx={{ minWidth: 36, color: TONE[tone], ...(item.description === undefined ? {} : { mt: 0.5 }) }}>
            {item.icon ?? icon}
          </ListItemIcon>
          <ListItemText
            primary={item.label}
            secondary={item.description}
            {...(item.description === undefined ? {} : { slotProps: { primary: { sx: { fontWeight: 600 } } } })}
          />
        </ListItem>
      ))}
    </List>
  );
}

export default IconList;
