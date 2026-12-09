import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import { SliderField, SwitchField, TextInputField } from "../../forms";
import { KeyValueList } from "../../lists";
import Panel from "./Panel";

const gallery: GalleryModule = {
  section: "surfaces",
  title: "Panel",
  demos: [
    {
      name: "A side column — titled panels over a form, untitled over the facts",
      render: () => (
        <Box sx={{ maxWidth: 300, display: "grid", gap: 2 }}>
          <Panel title="Size" testId="gallery-panel-size">
            <WithState initial="150">
              {(width, setWidth) => <TextInputField label="Width" type="number" value={width} onChange={setWidth} end="mm" testId="gallery-panel-width" />}
            </WithState>
            <Box>
              <Button variant="outlined" startIcon={<AddPhotoAlternateRoundedIcon />}>
                Use another image
              </Button>
            </Box>
          </Panel>
          <Panel testId="gallery-panel-facts">
            <KeyValueList
              testId="gallery-panel-facts-list"
              ariaLabel="About the image"
              rows={[
                { id: "image", label: "Image", value: "1920 × 1282 px", dir: "ltr" },
                { id: "size", label: "Size", value: "150 × 100 mm", dir: "ltr" },
                { id: "name", label: "Name", value: "כוס קפה", dir: "auto" },
              ]}
            />
          </Panel>
        </Box>
      ),
    },
    {
      name: "Its title one level down — an h3 under the screen's h2",
      render: () => (
        <Box sx={{ maxWidth: 300 }}>
          <Panel title="פרטים" headingLevel={3} testId="gallery-panel-h3">
            <Box sx={{ typography: "body2" }} dir="auto">
              שלושה קבצים, נשמרו היום.
            </Box>
          </Panel>
        </Box>
      ),
    },
    {
      name: "Compact — the boxes in a bar under a preview, one named as a group",
      render: () => (
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "stretch" }}>
          <Box sx={{ width: 230 }}>
            <Panel density="compact" testId="gallery-panel-zoom">
              <WithState initial={1}>
                {(zoom, setZoom) => <SliderField label="Zoom" value={zoom} min={1} max={5} step={0.1} onChange={setZoom} testId="gallery-panel-zoom-slider" />}
              </WithState>
            </Panel>
          </Box>
          <Panel density="compact" title="Position (px)" ariaLabel="The selection's top-left corner, in pixels" testId="gallery-panel-position">
            <Box dir="ltr" sx={{ display: "flex", gap: 1.5, maxWidth: 220 }}>
              <WithState initial="0">
                {(x, setX) => <TextInputField label="x" type="number" value={x} onChange={setX} testId="gallery-panel-x" />}
              </WithState>
              <WithState initial="129">
                {(y, setY) => <TextInputField label="y" type="number" value={y} onChange={setY} testId="gallery-panel-y" />}
              </WithState>
            </Box>
          </Panel>
        </Box>
      ),
    },
    {
      name: "Comfortable — a settings tab's body",
      render: () => (
        <Panel density="comfortable" title="Saving" testId="gallery-panel-settings">
          <Box sx={{ color: "text.secondary", typography: "body2" }}>How a file is written when you save it.</Box>
          <WithState initial={true}>
            {(on, setOn) => <SwitchField label="Embed the colour profile" checked={on} onChange={setOn} testId="gallery-panel-switch" />}
          </WithState>
        </Panel>
      ),
    },
  ],
};

export default gallery;
