import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import SplitPanes from "./SplitPanes";

const pane = (words: string) => (
  <Box sx={{ p: 2 }}>
    <Typography variant="body2" dir="auto">
      {words}
    </Typography>
  </Box>
);

const gallery: GalleryModule<PatternSectionId> = {
  section: "layout",
  title: "SplitPanes",
  demos: [
    {
      name: "Three panes — drag a separator, or focus it: the arrows, Shift, Home and End",
      render: () => (
        <Box sx={{ height: 240, border: "1px solid", borderColor: "divider" }}>
          <SplitPanes
            start={pane("רשימה — the list")}
            middle={pane("The middle pane takes the room that is left.")}
            end={pane("The details of what is selected.")}
            startSeparatorLabel="Resize the list"
            endSeparatorLabel="Resize the details"
            testId="gallery-panes-three"
          />
        </Box>
      ),
    },
    {
      name: "Two panes, the widths remembered, the list at most 360 px",
      render: () => (
        <Box sx={{ height: 200, border: "1px solid", borderColor: "divider" }}>
          <SplitPanes
            start={pane("A list.")}
            middle={pane("Its detail.")}
            startWidth={220}
            maxWidth={360}
            startSeparatorLabel="Resize the list"
            endSeparatorLabel="Resize the detail"
            storageKey="gallery-panes-two"
            testId="gallery-panes-two"
          />
        </Box>
      ),
    },
    {
      name: "A narrow container: no pane can be pushed past it",
      render: () => (
        <Box sx={{ height: 160, width: 480, maxWidth: "100%", border: "1px solid", borderColor: "divider" }}>
          <SplitPanes
            start={pane("Start")}
            middle={pane("Middle")}
            end={pane("End")}
            minWidth={96}
            startSeparatorLabel="Resize the start pane"
            endSeparatorLabel="Resize the end pane"
            testId="gallery-panes-narrow"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
