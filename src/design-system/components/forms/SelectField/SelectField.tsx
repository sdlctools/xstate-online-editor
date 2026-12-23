import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import InputAdornment from "@mui/material/InputAdornment";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import ListSubheader from "@mui/material/ListSubheader";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import CheckBoxIcon from "@mui/icons-material/CheckBox";
import CheckBoxOutlineBlankIcon from "@mui/icons-material/CheckBoxOutlineBlank";

import { visuallyHidden, type VisibleLabel } from "../../a11y";

/**
 * A select's floor: 160 px, or its container where that is narrower
 * — a select in a half-panel column fits it rather than overflowing by the
 * difference. Where the container is wider nothing changes.
 */
const SELECT_MIN_WIDTH = "min(160px, 100%)";

/** One choice. All but `value` and `label` optional; a plain list needs none of them. */
export type SelectOption = {
  value: string;
  label: ReactNode;
  disabled?: boolean;
  /** An icon before the words (a shape, a folder). */
  icon?: ReactNode;
  /** A line under the words (a record's state and date, a category's path). */
  secondary?: ReactNode;
  /**
   * The heading it is listed under ("Basic shapes"): one is drawn wherever
   * the group changes from the option before, so keep a group's options
   * together. A heading can't be picked.
   */
  group?: string;
  /** Its depth in a tree: indented by it in the open list (a category under its parent). */
  level?: number;
  /** At the option's end (how many are under a category). */
  end?: ReactNode;
  /**
   * Its words in the closed field, where they are shorter than in the list:
   * a language's code ("EN") in a narrow header; with `multiple`, the picks
   * joined ("he, en"). Absent, its `label`.
   */
  short?: string;
};

/**
 * **A row at the end of the list that does something rather than being
 * picked** — "Add one", "Manage the list". Choosing it runs `onSelect`; the
 * value stays as it was.
 */
export type SelectAction = {
  id: string;
  label: ReactNode;
  /** A line under the words ("Opens the settings"). */
  secondary?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  onSelect: () => void;
};

/** An action row's value inside the select: never one of the options'. */
const ACTION_PREFIX = "@@select-action:";

/**
 * One choice (`value: string`), or several (`multiple`, `value: string[]`, a
 * tick box on each option). Only a single choice takes an `emptyOption`: with
 * several, none picked is already "any".
 */
export type SelectFieldValue =
  | {
      multiple?: false;
      value: string;
      onChange: (value: string) => void;
      locked?: undefined;
      /** A first "any" choice, whose value is `""` — a filter's "All categories". */
      emptyOption?: ReactNode;
      noneText?: never;
    }
  | {
      multiple: true;
      value: readonly string[];
      onChange: (value: string[]) => void;
      /** Always picked and not to be unpicked (a default language among its translations). */
      locked?: readonly string[];
      emptyOption?: never;
      /** The closed field's words while none is picked ("none"), faded; no choice of the list's. Absent, it is blank. */
      noneText?: string;
    };

export type SelectFieldProps = SelectFieldValue & {
  label: VisibleLabel;
  options: readonly SelectOption[];
  helperText?: ReactNode;
  /** The choice is not one it takes (none made where one is wanted): marked invalid, and `helperText` should say why. */
  error?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  /** Each option's text direction — `ltr` for codes and ids, `auto` for names. */
  optionDir?: "ltr" | "auto";
  /**
   * On the select's input; each option is `<testId>-option` with its
   * `data-value`, each group heading `<testId>-group`, each action
   * `<testId>-action-<id>`.
   */
  testId: string;
  /**
   * Where the test id goes: on the hidden `input` (the default), or on the
   * `display` — the visible combobox a click opens — for a screen whose tests
   * clicked it before it moved onto this field.
   */
  testIdOn?: "input" | "display";
  /**
   * **The label read, not drawn** — for a select whose place names
   * it already: a filter under its column's header ("Status" above, "Any
   * status" in it). The label stays the combobox's accessible name; the
   * outline has no notch for it. Absent, the label shows, as ever.
   */
  labelHidden?: boolean;
  /**
   * Rows after the options, each under a divider, that run something instead
   * of being picked (a switcher's "Add one", "Manage the list"). Each is
   * `<testId>-action-<id>`.
   */
  actions?: readonly SelectAction[];
  /**
   * `bar`: a select in a header or a toolbar — no drawn label (it is the
   * combobox's name and its tooltip on hover), the words and the arrow in the
   * bar's own colour, the outline in the divider's, and no 160 px floor (as
   * wide as its words). Absent, a form's field.
   */
  look?: "field" | "bar";
  /** An icon at the closed field's start, in its words' colour, faded (a language select's 文A). */
  startIcon?: ReactNode;
};

/**
 * **A select**: MUI's `TextField select`, small, its label always
 * shrunk (an empty "any" choice still shows its words), the test id on the
 * input. A value the options do not hold is still shown as chosen — a filter
 * read from a URL whose choice has since gone. It is at least 160 px wide, or
 * as wide as its container where that is narrower, so a grid of selects in a
 * half-panel column fits without `fullWidth`.
 *
 * An option may carry an icon, a line under its words, a group heading over
 * it, a depth in a tree (indented while the list is open), something at its
 * end and shorter words for the closed field. With `multiple` it picks
 * several, each option a tick box, some locked on, `noneText` said while none
 * is. `actions` end the list
 * with rows that do something rather than being picked.
 */
function SelectField(props: SelectFieldProps) {
  const {
    label,
    options,
    emptyOption,
    helperText,
    error = false,
    disabled = false,
    fullWidth = false,
    optionDir,
    testId,
    testIdOn = "input",
    labelHidden: labelHiddenProp = false,
    actions = [],
    look = "field",
    startIcon,
  } = props;
  const bar = look === "bar";
  const labelHidden = labelHiddenProp || bar;
  const many = props.multiple === true;
  // Ignored with `multiple` should a caller get past the type.
  const empty = many ? undefined : emptyOption;
  const noneText = props.multiple === true ? props.noneText : undefined;
  const shortWords = !many && options.some((option) => option.short !== undefined);
  const picked = (value: string) => (props.multiple === true ? props.value.includes(value) : props.value === value);
  const locked = (value: string) => props.multiple === true && (props.locked ?? []).includes(value);
  // A single value its options do not hold, still shown as chosen.
  const unknown = props.multiple === true || props.value === "" || options.some((option) => option.value === props.value) ? undefined : props.value;
  const items: ReactNode[] = [];
  options.forEach((option, index) => {
    // Keyed by its place: a group's name may head two runs of options.
    if (option.group !== undefined && option.group !== options[index - 1]?.group) {
      items.push(
        <ListSubheader key={`group-${index}`} data-testid={`${testId}-group`} sx={{ lineHeight: 2.5 }}>
          {option.group}
        </ListSubheader>,
      );
    }
    const rich = many || option.icon !== undefined || option.secondary !== undefined || option.end !== undefined;
    const Tick = picked(option.value) ? CheckBoxIcon : CheckBoxOutlineBlankIcon;
    items.push(
      <MenuItem
        key={option.value}
        value={option.value}
        disabled={option.disabled === true || locked(option.value)}
        dir={optionDir}
        data-testid={`${testId}-option`}
        sx={option.level === undefined || option.level === 0 ? undefined : { paddingInlineStart: 2 + option.level * 2.5 }}
      >
        {rich ? (
          <>
            {many && (
              <ListItemIcon>
                <Tick fontSize="small" color={picked(option.value) ? "primary" : "action"} />
              </ListItemIcon>
            )}
            {option.icon !== undefined && <ListItemIcon sx={{ color: "text.secondary" }}>{option.icon}</ListItemIcon>}
            <ListItemText primary={option.label} secondary={option.secondary} sx={{ my: 0 }} slotProps={{ secondary: { variant: "caption" } }} />
            {option.end !== undefined && <Box sx={{ marginInlineStart: 1, flexShrink: 0 }}>{option.end}</Box>}
          </>
        ) : (
          option.label
        )}
      </MenuItem>,
    );
  });
  for (const action of actions) {
    // The divider is the row's top border: a Select makes every child an option, a <Divider> an empty one.
    items.push(
      <MenuItem
        key={`action-${action.id}`}
        value={`${ACTION_PREFIX}${action.id}`}
        disabled={action.disabled}
        data-testid={`${testId}-action-${action.id}`}
        sx={{ borderTop: 1, borderColor: "divider", mt: 0.5, pt: 1 }}
      >
        {action.icon !== undefined && <ListItemIcon sx={{ color: "text.secondary" }}>{action.icon}</ListItemIcon>}
        <ListItemText primary={action.label} secondary={action.secondary} sx={{ my: 0 }} slotProps={{ secondary: { variant: "caption" } }} />
      </MenuItem>,
    );
  }
  /** The action a pick names, if it names one — run instead of reporting a pick. */
  const actionOf = (pick: string) => (pick.startsWith(ACTION_PREFIX) ? actions.find((action) => `${ACTION_PREFIX}${action.id}` === pick) : undefined);
  const richField = options.some((option) => option.icon !== undefined || option.secondary !== undefined || option.end !== undefined);
  /** A value's words in the closed field: its option's short words, else its label; the empty choice's own words. */
  const words = (value: string): ReactNode => {
    if (value === "" && empty !== undefined) return empty;
    const option = options.find((one) => one.value === value);
    return option === undefined ? value : (option.short ?? option.label);
  };
  return (
    <TextField
      select
      size="small"
      label={label}
      value={props.multiple === true ? [...props.value] : props.value}
      onChange={(event) => {
        const next: unknown = event.target.value;
        const picks = typeof next === "string" ? (props.multiple === true ? next.split(",") : [next]) : (next as string[]);
        const action = picks.map(actionOf).find((one) => one !== undefined);
        if (action !== undefined) {
          action.onSelect();
          return;
        }
        if (props.multiple === true) {
          // A locked choice stays picked whatever was clicked.
          props.onChange([...new Set([...(props.locked ?? []), ...picks])]);
        } else {
          props.onChange(next as string);
        }
      }}
      helperText={helperText}
      error={error}
      disabled={disabled}
      fullWidth={fullWidth}
      slotProps={{
        htmlInput: { "data-testid": testIdOn === "input" ? testId : undefined },
        select: {
          displayEmpty: empty !== undefined || noneText !== undefined,
          ...(many && {
            multiple: true,
            renderValue: (value: unknown) => {
              const parts = (value as string[]).map(words);
              if (parts.length === 0 && noneText !== undefined) {
                return (
                  <Box component="span" sx={{ color: "text.secondary" }}>
                    {noneText}
                  </Box>
                );
              }
              return parts.every((part) => typeof part === "string")
                ? parts.join(", ")
                : parts.map((part, index) => (
                    <span key={index}>
                      {index === 0 ? null : ", "}
                      {part}
                    </span>
                  ));
            },
          }),
          ...(shortWords && { renderValue: (value: unknown) => words(value as string) }),
          ...((testIdOn === "display" || bar) && {
            SelectDisplayProps: { ...(testIdOn === "display" && { "data-testid": testId }), ...(bar && typeof label === "string" && { title: label }) } as object,
          }),
        },
        inputLabel: { shrink: true, ...(labelHidden && { sx: visuallyHidden }) },
        input: {
          // The outline is told of no label, so it leaves no gap: `notched: false` isn't enough, `displayEmpty` opens it.
          ...(labelHidden && { label: undefined }),
          ...(startIcon !== undefined && {
            startAdornment: (
              <InputAdornment position="start" sx={{ color: "inherit", opacity: 0.56, "& .MuiSvgIcon-root": { fontSize: "1.25rem" } }}>
                {startIcon}
              </InputAdornment>
            ),
          }),
        },
      }}
      sx={{
        ...(bar
          ? {
              "& .MuiInputBase-root, & .MuiSelect-icon": { color: "inherit" },
              "& .MuiOutlinedInput-notchedOutline": { borderColor: "divider" },
              "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "text.secondary" },
            }
          : { minWidth: SELECT_MIN_WIDTH }),
        // The closed field draws the chosen option's parts: in a row, as in the list.
        ...(richField && {
          "& .MuiSelect-select": { display: "flex", alignItems: "center", gap: 1 },
          "& .MuiSelect-select .MuiListItemIcon-root": { minWidth: 0 },
        }),
      }}
    >
      {empty !== undefined && (
        <MenuItem value="" data-testid={`${testId}-option`}>
          {empty}
        </MenuItem>
      )}
      {unknown !== undefined && (
        <MenuItem value={unknown} dir={optionDir}>
          {unknown}
        </MenuItem>
      )}
      {items}
    </TextField>
  );
}

export default SelectField;
