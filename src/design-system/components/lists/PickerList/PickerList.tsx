import { useId, type ReactNode } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Checkbox from "@mui/material/Checkbox";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";

/**
 * One choice: its id (`null` is the "none" row — Unfiled, Top level), words,
 * depth in a tree, icon — or `image`, a picture in a round avatar — and a
 * `caption`, a line under the words.
 */
export type PickerItem = {
  id: string | null;
  label: ReactNode;
  depth?: number;
  icon?: ReactNode;
  image?: string;
  caption?: ReactNode;
  disabled?: boolean;
};

/**
 * One pick (`value: string | null | undefined`), or several (`multiple`,
 * `value: string[]`: a tick box on each row, the row a label around it).
 */
export type PickerListValue =
  | {
      multiple?: false;
      /** The chosen id — `null` for the "none" row, `undefined` for nothing chosen yet. */
      value: string | null | undefined;
      onChange: (id: string | null) => void;
    }
  | {
      multiple: true;
      /** The ticked ids. */
      value: readonly string[];
      /** Optional only for a `readOnly` list, which never calls it. */
      onChange?: (ids: string[]) => void;
    };

export type PickerListProps = PickerListValue & {
  items: readonly PickerItem[];
  /** The picked rows only, read back as a plain list — nothing to pick, nothing to tab to. */
  readOnly?: boolean;
  /** The list's accessible name ("Folder"). */
  ariaLabel: string;
  /** Box it in a bordered frame of this height that scrolls — for a long list in a form. */
  maxHeight?: number;
  /** The list's test id; each row is `<testId>-<id>`, the "none" row `<testId>-none`. */
  testId: string;
  /** The "none" row's own test id, for a screen whose tests named it before. */
  noneTestId?: string;
};

/**
 * **Pick one from a list** — the folder picker: dense rows (each
 * button in its own list item, so the list is a list of choices), the
 * chosen one selected (`aria-current`), a tree's depth as an indent from the
 * inline start (`2 + depth × 2.5`, so it mirrors), icons before the words
 * with a logical gap. With `multiple` it picks several: each row a label
 * around its tick box (one tab stop, a click anywhere on it ticks it).
 * `readOnly` reads the picks back: the picked rows only, nothing to pick.
 * A row's test id is on the row's own box in every mode (the button, the
 * label, the plain row), inside its list item.
 */
function PickerList(props: PickerListProps) {
  const { items, ariaLabel, maxHeight, readOnly = false, testId, noneTestId = `${testId}-none` } = props;
  const baseId = useId();
  const picked = (id: string | null) =>
    props.multiple === true ? id !== null && props.value.includes(id) : props.value !== undefined && id === props.value;
  const toggle = (id: string) => {
    if (props.multiple !== true || props.onChange === undefined) return;
    props.onChange(props.value.includes(id) ? props.value.filter((one) => one !== id) : [...props.value, id]);
  };
  const lead = (item: PickerItem) =>
    item.image !== undefined ? (
      <Avatar aria-hidden="true" src={item.image} alt="" sx={{ width: 32, height: 32, marginInlineEnd: 1.5 }} />
    ) : item.icon !== undefined ? (
      <Box aria-hidden="true" sx={{ display: "flex", marginInlineEnd: 1.5, color: "text.secondary" }}>
        {item.icon}
      </Box>
    ) : null;
  const rows = readOnly ? items.filter((item) => picked(item.id)) : items;
  return (
    <List
      dense
      disablePadding
      aria-label={ariaLabel}
      data-testid={testId}
      sx={
        maxHeight === undefined
          ? undefined
          : { maxHeight, overflowY: "auto", border: "1px solid", borderColor: "divider", borderRadius: 1, p: 0.5 }
      }
    >
      {rows.map((item) => {
        const selected = picked(item.id);
        const rowTestId = item.id === null ? noneTestId : `${testId}-${item.id}`;
        const text = (id?: string) => (
          <ListItemText
            primary={item.label}
            secondary={item.caption}
            sx={{ minWidth: 0 }}
            slotProps={{ primary: { dir: "auto", id } }}
          />
        );
        if (props.multiple === true || readOnly) {
          const titleId = `${baseId}-${item.id ?? "none"}`;
          const disabled = item.disabled === true || item.id === null;
          const rowSx = {
            display: "flex",
            alignItems: "center",
            width: "100%",
            py: 0.5,
            paddingInlineStart: 2 + (item.depth ?? 0) * 2.5,
            paddingInlineEnd: 1,
            borderRadius: 0.5,
          };
          return (
            <ListItem key={item.id ?? "none"} disablePadding>
              {readOnly ? (
                <Box data-testid={rowTestId} sx={rowSx}>
                  {lead(item)}
                  {text()}
                </Box>
              ) : (
                <Box
                  component="label"
                  data-testid={rowTestId}
                  sx={{
                    ...rowSx,
                    cursor: disabled ? "default" : "pointer",
                    "&:hover": disabled ? undefined : { bgcolor: "action.hover" },
                  }}
                >
                  {lead(item)}
                  {text(titleId)}
                  <Checkbox
                    edge="end"
                    size="small"
                    checked={selected}
                    disabled={disabled}
                    onChange={() => item.id !== null && toggle(item.id)}
                    slotProps={{ input: { "aria-labelledby": titleId } }}
                    sx={{ marginInlineStart: "auto" }}
                  />
                </Box>
              )}
            </ListItem>
          );
        }
        const onChange = props.onChange;
        return (
          <ListItem key={item.id ?? "none"} disablePadding>
            <ListItemButton
              selected={selected}
              disabled={item.disabled}
              aria-current={selected ? "true" : undefined}
              onClick={() => onChange(item.id)}
              data-testid={rowTestId}
              sx={{ borderRadius: 0.5, paddingInlineStart: 2 + (item.depth ?? 0) * 2.5 }}
            >
              {lead(item)}
              {text()}
            </ListItemButton>
          </ListItem>
        );
      })}
    </List>
  );
}

export default PickerList;
