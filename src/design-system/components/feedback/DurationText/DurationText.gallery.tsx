import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import type { GalleryModule } from "../../../gallery/types";
import DurationText from "./DurationText";

const SPANS = [45_000, 252_000, 3_780_000, 187_200_000];

const gallery: GalleryModule = {
  section: "feedback",
  title: "DurationText",
  demos: [
    {
      name: "Finished spans, in English",
      render: () => (
        <Stack sx={{ gap: 0.5 }}>
          {SPANS.map((ms) => (
            <DurationText key={ms} start={0} end={ms} locale="en" testId={`gallery-duration-en-${ms}`} />
          ))}
        </Stack>
      ),
    },
    {
      name: "The same spans, in Hebrew",
      render: () => (
        <Stack sx={{ gap: 0.5 }}>
          {SPANS.map((ms) => (
            <DurationText key={ms} start={0} end={ms} locale="he" testId={`gallery-duration-he-${ms}`} />
          ))}
        </Stack>
      ),
    },
    {
      name: "Still running — counts up (משך)",
      render: () => (
        <Stack direction="row" sx={{ gap: 1, alignItems: "baseline" }}>
          <Typography variant="body2">משך</Typography>
          <DurationText start={Date.now() - 65_000} end={null} locale="he" testId="gallery-duration-running" />
        </Stack>
      ),
    },
  ],
};

export default gallery;
