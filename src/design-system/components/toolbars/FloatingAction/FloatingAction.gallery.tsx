import Box from "@mui/material/Box";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CreateNewFolderRoundedIcon from "@mui/icons-material/CreateNewFolderRounded";

import type { GalleryModule } from "../../../gallery/types";
import FloatingAction from "./FloatingAction";

/* In the gallery it sits in the flow: fixed, it would float over the gallery's own page. */
const gallery: GalleryModule = {
  section: "toolbars",
  group: "actions",
  title: "FloatingAction",
  demos: [
    {
      name: "A list's one action (in a screen it is fixed above the footer, at the line's end)",
      render: () => (
        <Box sx={{ display: "flex" }}>
          <FloatingAction label="New project" icon={<CreateNewFolderRoundedIcon />} onClick={() => {}} placement="inline" testId="gallery-floating-action" />
        </Box>
      ),
    },
    {
      name: "Secondary, in Hebrew",
      render: () => (
        <Box sx={{ display: "flex" }}>
          <FloatingAction label="פריט חדש" icon={<AddRoundedIcon />} color="secondary" onClick={() => {}} placement="inline" testId="gallery-floating-action-he" />
        </Box>
      ),
    },
    {
      name: "Disabled",
      render: () => (
        <Box sx={{ display: "flex" }}>
          <FloatingAction label="New item" icon={<AddRoundedIcon />} disabled placement="inline" testId="gallery-floating-action-off" />
        </Box>
      ),
    },
  ],
};

export default gallery;
