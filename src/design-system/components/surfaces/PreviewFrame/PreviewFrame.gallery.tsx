import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";

import type { GalleryModule } from "../../../gallery/types";
import { demoPreview } from "../../../gallery/demoPreview";
import { EmptyState } from "../../states";
import Panel from "../Panel/Panel";
import PreviewFrame from "./PreviewFrame";

const saveButtons = (
  <>
    <Button variant="contained" startIcon={<DownloadRoundedIcon />}>
      Save SVG
    </Button>
    <Button variant="outlined" startIcon={<DownloadRoundedIcon />}>
      Save PNG
    </Button>
  </>
);

const gallery: GalleryModule = {
  section: "surfaces",
  title: "PreviewFrame",
  demos: [
    {
      name: "A page on the sunken ground — its size, Save SVG · Save PNG",
      render: () => (
        <Box sx={{ height: 320, display: "flex" }}>
          <PreviewFrame ground="sunken" inset centered status={<span dir="ltr">230.0 × 130.0 mm</span>} actions={saveButtons} testId="gallery-preview-page">
            <Box sx={{ width: 230, height: 130, boxShadow: 1 }}>{demoPreview}</Box>
          </PreviewFrame>
        </Box>
      ),
    },
    {
      name: "A white sheet, with tools of its own",
      render: () => (
        <Box sx={{ height: 320, display: "flex" }}>
          <PreviewFrame
            ground="sheet"
            inset
            centered
            status="8 מתוך 8 מקומות"
            tools={<Button size="small">Reset the layout</Button>}
            actions={saveButtons}
            testId="gallery-preview-sheet"
          >
            <Box sx={{ width: 200, height: 120, border: "1px dashed", borderColor: "grey.500" }} />
          </PreviewFrame>
        </Box>
      ),
    },
    {
      name: "Nothing in it yet — an empty state, no bar",
      render: () => (
        <Box sx={{ height: 240, display: "flex" }}>
          <PreviewFrame ground="sunken" inset centered testId="gallery-preview-empty">
            <EmptyState
              action={
                <Button variant="contained" startIcon={<AddPhotoAlternateRoundedIcon />}>
                  Choose an image
                </Button>
              }
              testId="gallery-preview-empty-state"
            >
              Choose an image to see it here.
            </EmptyState>
          </PreviewFrame>
        </Box>
      ),
    },
    {
      name: "A surface that fills the frame, over a bar of controls in boxes",
      render: () => (
        <Box sx={{ height: 360, display: "flex" }}>
          <PreviewFrame
            bar="controls"
            tools={
              <>
                <Panel density="compact" title="Zoom" testId="gallery-preview-zoom">
                  <Box sx={{ typography: "body2" }}>1 ×</Box>
                </Panel>
                <Panel density="compact" title="Position (px)" testId="gallery-preview-position">
                  <Box dir="ltr" sx={{ typography: "body2" }}>
                    0, 129
                  </Box>
                </Panel>
                <Box sx={{ marginInlineStart: "auto", alignSelf: "center" }}>
                  <Button variant="contained">Save</Button>
                </Box>
              </>
            }
            testId="gallery-preview-controls"
          >
            <Box sx={{ flexGrow: 1 }}>{demoPreview}</Box>
          </PreviewFrame>
        </Box>
      ),
    },
  ],
};

export default gallery;
