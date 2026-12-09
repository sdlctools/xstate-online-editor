import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";

import type { GalleryModule } from "../../../gallery/types";
import { KeyValueList } from "../../lists";
import Panel from "../Panel/Panel";
import PanelSection from "./PanelSection";

const gallery: GalleryModule = {
  section: "surfaces",
  title: "PanelSection",
  demos: [
    {
      name: "A settings tab's part — a profile to upload, under the tab's first line",
      render: () => (
        <Panel density="comfortable" testId="gallery-panel-section-settings">
          <Box sx={{ color: "text.secondary", typography: "body2" }}>How the files you save are made.</Box>
          <PanelSection title="Colour profile" testId="gallery-panel-section-profile">
            <Box sx={{ typography: "body2" }}>No profile yet. Upload the ICC profile of your device.</Box>
            <Box>
              <Button variant="outlined" startIcon={<UploadFileRoundedIcon />}>
                Upload a profile
              </Button>
            </Box>
          </PanelSection>
        </Panel>
      ),
    },
    {
      name: "Facts in two parts — the whole's, then a part's (an h3 under the panel's title)",
      render: () => (
        <Box sx={{ maxWidth: 300 }}>
          <Panel title="Shape" testId="gallery-panel-section-facts">
            <KeyValueList
              testId="gallery-panel-section-whole"
              ariaLabel="The whole shape"
              rows={[
                { id: "radius", label: "Outer radius", value: "327.5 mm", dir: "ltr" },
                { id: "angle", label: "Angle", value: "51.66°", dir: "ltr" },
              ]}
            />
            <PanelSection title="אחרי החיתוך" level={3} testId="gallery-panel-section-cut">
              <KeyValueList
                testId="gallery-panel-section-cut-list"
                ariaLabel="אחרי החיתוך"
                rows={[
                  { id: "angle", label: "Angle", value: "46.5°", dir: "ltr" },
                  { id: "name", label: "Name", value: "כוס עם ידית", dir: "auto" },
                ]}
              />
            </PanelSection>
          </Panel>
        </Box>
      ),
    },
  ],
};

export default gallery;
