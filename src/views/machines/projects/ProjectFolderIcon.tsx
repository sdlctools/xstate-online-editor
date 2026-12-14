/**
 * **A project's icon**: the folder (`FolderRounded`, as every folder of the tree) with a **badge**, a small dot in its
 * top corner, marking the folder that holds `project.json` — a project, not a folder of projects (as an IDE marks the
 * folder that holds its own project file). The same badge as the entry's robot (`EntryMachineIcon.tsx`): the warning
 * colour (a warm accent, not the selection's) and a ring in the paper colour. Decorative: the row is named by the
 * project's title, and its kind said by the tree's shape.
 *
 * `projectNav.ts` types it as an `SvgIconComponent`, so the shell's nav model takes it like any icon
 * (`<Icon fontSize="small" />`).
 */
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import Box from "@mui/material/Box";
import type { SvgIconProps } from "@mui/material/SvgIcon";

export default function ProjectFolderIcon(props: SvgIconProps) {
  return (
    <Box component="span" sx={{ position: "relative", display: "inline-flex" }}>
      <FolderRoundedIcon {...props} />
      <Box
        component="span"
        aria-hidden
        data-testid="ProjectBadge"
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
