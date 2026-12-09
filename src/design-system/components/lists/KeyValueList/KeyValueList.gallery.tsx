import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import CachedIcon from "@mui/icons-material/Cached";

import type { GalleryModule } from "../../../gallery/types";
import { IconAction } from "../../toolbars";
import KeyValueList from "./KeyValueList";

const gallery: GalleryModule = {
  section: "lists",
  title: "KeyValueList",
  demos: [
    {
      name: "A few facts — a long value wraps",
      render: () => (
        <Box sx={{ maxWidth: 320 }}>
          <KeyValueList
            rows={[
              { id: "project", label: "Project", value: "Website relaunch — the landing page, the pricing table and every sign-up form", dir: "ltr" },
              { id: "date", label: "Due", value: "2026-12-03", dir: "ltr" },
              { id: "budget", label: "Budget", value: "12,500", dir: "ltr" },
            ]}
            testId="gallery-key-values"
          />
        </Box>
      ),
    },
    {
      name: "Dense — a few facts in a bar's box, the values on one line",
      render: () => (
        <Box sx={{ display: "inline-block", border: 1, borderColor: "divider", borderRadius: 1, px: 1.5, py: 1 }}>
          <KeyValueList
            dense
            rows={[
              { id: "size", label: "Size", value: "1920 × 1282 px · 3.13 MB", dir: "ltr" },
              { id: "duration", label: "Duration", value: "00:04:12", dir: "ltr" },
              { id: "updated", label: "Updated", value: "2026-05-21 14:03", dir: "ltr" },
              { id: "ratio", label: "Ratio", value: "16:9", dir: "ltr" },
            ]}
            testId="gallery-key-values-dense"
          />
        </Box>
      ),
    },
    {
      name: "A reader's words (Hebrew values, switch to RTL)",
      render: () => (
        <Box sx={{ maxWidth: 320 }}>
          <KeyValueList
            rows={[
              { id: "name", label: "Name", value: "דוח רבעוני", dir: "auto" },
              { id: "note", label: "Note", value: "לשלוח עד יום חמישי", dir: "auto" },
            ]}
            testId="gallery-key-values-he"
          />
        </Box>
      ),
    },
    {
      name: "Settings read back — a line under a name, an action beside one",
      render: () => (
        <Box sx={{ maxWidth: 380 }}>
          <KeyValueList
            rows={[
              { id: "name", label: "Name", caption: "Website title", value: "אתר הדגמה", dir: "auto" },
              { id: "language", label: "Language", caption: "Default app language", value: "en" },
              {
                id: "preview",
                label: "Preview url",
                value: <Link href="#preview">preview.example.com</Link>,
                action: (
                  <IconAction label="Refresh the preview" onClick={() => {}} testId="gallery-key-value-refresh">
                    <CachedIcon fontSize="small" />
                  </IconAction>
                ),
              },
            ]}
            testId="gallery-key-value-settings"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
