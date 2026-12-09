import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";

import type { GalleryModule } from "../../../gallery/types";
import EmptyState from "./EmptyState";

const gallery: GalleryModule = {
  section: "states",
  title: "EmptyState",
  demos: [
    { name: "Words alone", render: () => <EmptyState testId="gallery-empty">No orders match the filters.</EmptyState> },
    {
      name: "With an icon and an action",
      render: () => (
        <EmptyState
          icon={<FolderOpenOutlinedIcon />}
          action={
            <Button size="small" variant="contained">
              New report
            </Button>
          }
          testId="gallery-empty-action"
        >
          No saved reports yet.
        </EmptyState>
      ),
    },
    {
      name: "A notice in the middle of an empty tab (tone=\"notice\", fill)",
      render: () => (
        <Box sx={{ height: 220, border: "1px solid", borderColor: "divider" }}>
          <EmptyState tone="notice" fill testId="gallery-empty-notice">
            No settings found.
          </EmptyState>
        </Box>
      ),
    },
  ],
};

export default gallery;
