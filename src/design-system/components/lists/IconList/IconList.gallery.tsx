import Box from "@mui/material/Box";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import TranslateRoundedIcon from "@mui/icons-material/TranslateRounded";
import PaletteRoundedIcon from "@mui/icons-material/PaletteRounded";

import type { GalleryModule } from "../../../gallery/types";
import IconList from "./IconList";

const gallery: GalleryModule = {
  section: "lists",
  title: "IconList",
  demos: [
    {
      name: "What is included — a tick in the success colour before each line",
      render: () => (
        <Box sx={{ maxWidth: 480 }}>
          <IconList
            icon={<CheckCircleOutlineRoundedIcon fontSize="small" />}
            tone="success"
            ariaLabel="What is included"
            items={[
              { id: "shell", label: "A header, a sidebar of folders and a footer" },
              { id: "languages", label: "English and Hebrew — עברית, right to left" },
              { id: "tests", label: "Unit tests and rendered UI tests" },
            ]}
            testId="gallery-icon-list-included"
          />
        </Box>
      ),
    },
    {
      name: "A line's own icon, in the primary colour",
      render: () => (
        <Box sx={{ maxWidth: 480 }}>
          <IconList
            tone="primary"
            ariaLabel="What a plan gives"
            items={[
              { id: "languages", label: "Two languages", icon: <TranslateRoundedIcon fontSize="small" /> },
              { id: "themes", label: "Three themes, light and dark", icon: <PaletteRoundedIcon fontSize="small" /> },
            ]}
            testId="gallery-icon-list-own"
          />
        </Box>
      ),
    },
    {
      name: "Features — a description under each line",
      render: () => (
        <Box sx={{ maxWidth: 480 }}>
          <IconList
            tone="primary"
            ariaLabel="Why this app"
            items={[
              {
                id: "languages",
                label: "Two languages",
                description: "English and Hebrew — עברית, right to left, the whole app mirrored.",
                icon: <TranslateRoundedIcon fontSize="small" />,
              },
              {
                id: "themes",
                label: "Three themes",
                description: "Each in light and dark, every colour checked for contrast.",
                icon: <PaletteRoundedIcon fontSize="small" />,
              },
            ]}
            testId="gallery-icon-list-described"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
