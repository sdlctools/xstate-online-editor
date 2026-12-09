import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import SegmentedToggle from "./SegmentedToggle";

const UNITS = [
  { value: "in", label: "inches" },
  { value: "mm", label: "millimetres" },
] as const;

const gallery: GalleryModule = {
  section: "forms",
  group: "choices",
  title: "SegmentedToggle",
  demos: [
    {
      name: "Two words — units",
      render: () => (
        <WithState initial={"mm" as "in" | "mm"}>
          {(value, setValue) => <SegmentedToggle options={UNITS} value={value} onChange={setValue} ariaLabel="Units" testId="gallery-segmented-units" />}
        </WithState>
      ),
    },
    {
      name: "Three, medium",
      render: () => (
        <WithState initial="portrait">
          {(value, setValue) => (
            <SegmentedToggle
              options={[
                { value: "portrait", label: "Portrait" },
                { value: "landscape", label: "Landscape" },
                { value: "auto", label: "Best fit" },
              ]}
              value={value}
              onChange={setValue}
              ariaLabel="Orientation"
              size="medium"
              testId="gallery-segmented-three"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "With a help caption that describes it — a colour mode",
      render: () => (
        <WithState initial="system">
          {(value, setValue) => (
            <SegmentedToggle
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
                { value: "system", label: "System" },
              ]}
              value={value}
              onChange={setValue}
              ariaLabel="Color mode"
              size="medium"
              help="Every theme has a light and a dark version; the switch in the header moves between them."
              testId="gallery-segmented-help"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "Full width, Hebrew words, with a caption — a form's row",
      render: () => (
        <Box sx={{ maxWidth: 360 }}>
          <WithState initial="all">
            {(value, setValue) => (
              <SegmentedToggle
                options={[
                  { value: "all", label: "הכול" },
                  { value: "open", label: "פתוחים" },
                  { value: "closed", label: "סגורים" },
                ]}
                value={value}
                onChange={setValue}
                ariaLabel="מצב"
                fullWidth
                help="אילו רשומות להציג."
                testId="gallery-segmented-full"
              />
            )}
          </WithState>
        </Box>
      ),
    },
    {
      name: "Full width, disabled",
      render: () => (
        <Box sx={{ maxWidth: 360 }}>
          <SegmentedToggle options={UNITS} value="in" onChange={() => {}} ariaLabel="Units" fullWidth disabled testId="gallery-segmented-off" />
        </Box>
      ),
    },
  ],
};

export default gallery;
