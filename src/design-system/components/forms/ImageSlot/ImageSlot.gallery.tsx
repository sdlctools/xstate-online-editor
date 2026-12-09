import { useMemo } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { useTheme } from "@mui/material/styles";

import type { GalleryModule } from "../../../gallery/types";
import WithHook from "../../../gallery/WithHook";
import WithState from "../../../gallery/WithState";
import ImageSlot from "./ImageSlot";

/** A sample picture as a file, drawn in the preview theme's own colours (no colour of the gallery's). */
const useSamplePicture = (name: string): File => {
  const { palette } = useTheme();
  return useMemo(() => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${palette.primary.main}"/><stop offset="1" stop-color="${palette.secondary.main}"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="50" r="22" fill="${palette.background.paper}" fill-opacity="0.8"/></svg>`;
    return new File([svg], name, { type: "image/svg+xml" });
  }, [name, palette.primary.main, palette.secondary.main, palette.background.paper]);
};

const tile = { maxWidth: 260 } as const;

const gallery: GalleryModule = {
  section: "forms",
  group: "dates-files",
  title: "ImageSlot",
  demos: [
    {
      name: "Empty — choose or drop a picture (live)",
      render: () => (
        <Box sx={tile}>
          <WithState initial={undefined as File | undefined}>
            {(file, setFile) => (
              <ImageSlot
                title="Front view"
                caption="Required"
                help="Face the camera, in even light."
                file={file}
                previewAlt="Preview of the front view"
                accept="image/*"
                onFile={setFile}
                chooseLabel="Choose a picture"
                replaceLabel="Replace"
                onRemove={() => setFile(undefined)}
                removeLabel="Remove"
                testId="gallery-image-slot"
              />
            )}
          </WithState>
        </Box>
      ),
    },
    {
      name: "A picture chosen — its preview, its name, replace and remove",
      render: () => (
        <Box sx={tile}>
          <WithHook hook={useSamplePicture} args={["front-view.svg"]}>
            {(file) => (
              <ImageSlot
                title="Front view"
                caption="Required"
                file={file}
                previewAlt="Preview of the front view"
                accept="image/*"
                onFile={() => {}}
                chooseLabel="Choose a picture"
                replaceLabel="Replace"
                onRemove={() => {}}
                removeLabel="Remove"
                testId="gallery-image-slot-full"
              />
            )}
          </WithHook>
        </Box>
      ),
    },
    {
      name: "Hebrew words, a wide preview and an extra action",
      render: () => (
        <Box sx={{ maxWidth: 320 }}>
          <WithHook hook={useSamplePicture} args={["צד-שמאל.svg"]}>
            {(file) => (
              <ImageSlot
                title="מבט מהצד"
                caption="רשות"
                help="הפנים בפרופיל, הכתף בתמונה."
                file={file}
                previewAlt="תצוגה מקדימה של המבט מהצד"
                accept="image/*"
                onFile={() => {}}
                chooseLabel="בחירת תמונה"
                replaceLabel="החלפה"
                onRemove={() => {}}
                removeLabel="הסרה"
                aspectRatio="4 / 3"
                actions={
                  <Button size="small" variant="outlined">
                    מצלמה
                  </Button>
                }
                testId="gallery-image-slot-he"
              />
            )}
          </WithHook>
        </Box>
      ),
    },
    {
      name: "Disabled (while saving)",
      render: () => (
        <Box sx={tile}>
          <ImageSlot
            title="Back view"
            caption="Optional"
            file={undefined}
            previewAlt="Preview of the back view"
            accept="image/*"
            onFile={() => {}}
            chooseLabel="Choose a picture"
            disabled
            testId="gallery-image-slot-off"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
