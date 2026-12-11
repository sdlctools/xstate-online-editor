/**
 * **The entry's icon**: the machine-file robot (`SmartToyOutlined`, the same kind of thing as every file that defines
 * a machine) with a **badge**, a small dot in its top corner, marking the one that starts the system. A badge rather
 * than a colour: the sidebar already turns the active item's icon primary, so a coloured robot would read as "open";
 * the dot stays visible in every state, theme and scheme. It takes the warning colour (a warm accent, not the
 * selection's) and a ring in the paper colour, so it stands off the robot's outline. Decorative: the tooltip says "the
 * entry" in words.
 *
 * `projectNav.ts` types it as an `SvgIconComponent`, so the shell's nav model takes it like any icon
 * (`<Icon fontSize="small" />`).
 */
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import Box from "@mui/material/Box";
import type { SvgIconProps } from "@mui/material/SvgIcon";

export default function EntryMachineIcon(props: SvgIconProps) {
  return (
    <Box component="span" sx={{ position: "relative", display: "inline-flex" }}>
      <SmartToyOutlinedIcon {...props} />
      <Box
        component="span"
        aria-hidden
        data-testid="EntryBadge"
        sx={{
          position: "absolute",
          top: -2,
          insetInlineEnd: -3,
          width: 8,
          height: 8,
          borderRadius: "50%",
          bgcolor: "warning.main",
          border: 1.5,
          borderColor: "background.paper",
          boxSizing: "content-box",
        }}
      />
    </Box>
  );
}
