import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";

import type { GalleryModule } from "../../../gallery/types";
import PicturePane from "./PicturePane";

/** A picture with transparent parts the app already ships (`public/favicon.svg`), so the checkerboard shows through. */
const PICTURE = "/favicon.svg";

const gallery: GalleryModule = {
  section: "surfaces",
  title: "PicturePane",
  demos: [
    {
      name: "A picture on the checkerboard",
      render: () => (
        <Box sx={{ maxWidth: 290 }}>
          <PicturePane image={PICTURE} imageAlt="The app's mark" testId="gallery-picture-pane" />
        </Box>
      ),
    },
    {
      name: "A new record, no picture yet",
      render: () => (
        <Box sx={{ maxWidth: 290 }}>
          <PicturePane imageAlt="" testId="gallery-picture-pane-empty" />
        </Box>
      ),
    },
    {
      name: "Plain and wide, with a way to change it — תמונה חדשה",
      render: () => (
        <Box sx={{ maxWidth: 290 }}>
          <PicturePane
            image={PICTURE}
            imageAlt="סמל האפליקציה"
            ratio="4 / 3"
            checkerboard={false}
            footer={
              <Button variant="outlined" fullWidth startIcon={<AddPhotoAlternateRoundedIcon />}>
                תמונה חדשה
              </Button>
            }
            testId="gallery-picture-pane-plain"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
