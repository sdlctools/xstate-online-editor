import { useId, useRef, useState, type ReactNode } from "react";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import Button from "@mui/material/Button";
import ButtonGroup from "@mui/material/ButtonGroup";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { useTheme } from "@mui/material/styles";

import { visuallyHidden, type VisibleLabel } from "../../a11y";

/** One entry of the arrow's menu. `selected` makes the menu a choice (a radio menu): the entry now in force is checked. */
export type SplitMenuOption = {
  id: string;
  label: VisibleLabel;
  icon?: ReactNode;
  selected?: boolean;
  disabled?: boolean;
};

export type SplitMenuButtonProps = {
  /** The main button's words. */
  label: VisibleLabel;
  startIcon?: ReactNode;
  /**
   * The main button pressed. Absent, the main button opens the menu too (a
   * unit picker, mm ▾): it is then the one control, named by `menuLabel` and its
   * words ("Units mm"), and the arrow is only drawn.
   */
  onClick?: () => void;
  /** The arrow's accessible name — what its menu is ("Sign-in options", "Language", "Units"). */
  menuLabel: string;
  options: readonly SplitMenuOption[];
  /** An entry picked; the menu closes. */
  onSelect: (id: string) => void;
  variant?: "outlined" | "contained";
  color?: "primary" | "secondary" | "info" | "inherit";
  size?: "small" | "medium" | "large";
  /** The main button takes the width left over (a side column's New image ▾). */
  fullWidth?: boolean;
  disabled?: boolean;
  /** The group's test id; the main button `<testId>-main`, the arrow `<testId>-arrow`, the menu `<testId>-menu`, an entry `<testId>-option-<id>`. */
  testId: string;
};

/**
 * **A button with an arrow beside it that opens a menu** — a split button
 * (Log in ▾ Log in / Register; 🌐 en ▾ the languages; New image ▾ From this
 * computer / From a link / Media library). What the main button does and
 * what an entry does are the
 * host's: an entry may run at once (a language) or become the main button's
 * action (Login → Register), in which case the host passes `selected`.
 */
function SplitMenuButton({
  label,
  startIcon,
  onClick,
  menuLabel,
  options,
  onSelect,
  variant = "outlined",
  color = "primary",
  size = "small",
  fullWidth = false,
  disabled = false,
  testId,
}: SplitMenuButtonProps) {
  const { direction } = useTheme();
  const groupRef = useRef<HTMLDivElement>(null);
  // The group the menu hangs from while it is open; `null` is closed.
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = anchor !== null;
  const menuId = useId();
  // Popover places by the page's sides, so the inline end is picked here.
  const end = direction === "rtl" ? "left" : "right";
  const isChoice = options.some((option) => option.selected !== undefined);
  const toggle = () => setAnchor(open ? null : groupRef.current);
  // Without its own action the main button is the menu's button.
  const mainOpens = onClick === undefined;
  const popupProps = {
    "aria-haspopup": "menu",
    "aria-expanded": open,
    "aria-controls": open ? menuId : undefined,
  } as const;
  return (
    <>
      <ButtonGroup
        ref={groupRef}
        variant={variant}
        color={color}
        size={size}
        disabled={disabled}
        fullWidth={fullWidth}
        data-testid={testId}
        sx={fullWidth ? { "& > :first-of-type": { flexGrow: 1 } } : undefined}
      >
        <Button
          id={`${menuId}-main`}
          onClick={mainOpens ? toggle : onClick}
          startIcon={startIcon}
          data-testid={`${testId}-main`}
          sx={{ textTransform: "none" }}
          {...(mainOpens ? { ...popupProps, "aria-labelledby": `${menuId}-name ${menuId}-main` } : {})}
        >
          {mainOpens && (
            <span id={`${menuId}-name`} style={visuallyHidden}>
              {menuLabel}
            </span>
          )}
          {label}
        </Button>
        <Button
          {...(mainOpens ? { "aria-hidden": true, tabIndex: -1 } : { "aria-label": menuLabel, ...popupProps })}
          onClick={toggle}
          data-testid={`${testId}-arrow`}
          sx={{ px: 0, flexGrow: 0, width: "auto", minWidth: 32 }}
        >
          <ArrowDropDownIcon />
        </Button>
      </ButtonGroup>
      <Menu
        open={open}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: end }}
        transformOrigin={{ vertical: "top", horizontal: end }}
        dir={direction}
        data-testid={`${testId}-menu`}
        slotProps={{ list: { id: menuId }, paper: { sx: { minWidth: anchor?.offsetWidth } } }}
      >
        {options.map((option) => (
          <MenuItem
            key={option.id}
            selected={option.selected === true}
            disabled={option.disabled}
            role={isChoice ? "menuitemradio" : "menuitem"}
            aria-checked={isChoice ? option.selected === true : undefined}
            data-testid={`${testId}-option-${option.id}`}
            onClick={() => {
              setAnchor(null);
              onSelect(option.id);
            }}
          >
            {option.icon !== undefined && <ListItemIcon>{option.icon}</ListItemIcon>}
            <ListItemText>{option.label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

export default SplitMenuButton;
