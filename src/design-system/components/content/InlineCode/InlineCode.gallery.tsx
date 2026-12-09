import Typography from "@mui/material/Typography";

import type { GalleryModule } from "../../../gallery/types";
import InlineCode from "./InlineCode";

const gallery: GalleryModule = {
  section: "content",
  title: "InlineCode",
  demos: [
    {
      name: "In a line of prose",
      render: () => (
        <Typography sx={{ color: "text.secondary" }}>
          Run <InlineCode>yarn test:run</InlineCode> before a commit; the <InlineCode>testId</InlineCode> prop names each part.
        </Typography>
      ),
    },
    {
      name: "Inside a Hebrew sentence it stays left to right",
      render: () => (
        <Typography dir="auto" sx={{ color: "text.secondary" }}>
          מריצים <InlineCode>yarn test:run --project unit</InlineCode> לפני כל שמירה.
        </Typography>
      ),
    },
    {
      name: "A long token wraps rather than overflow",
      render: () => (
        <Typography sx={{ maxWidth: 260 }}>
          The file is <InlineCode testId="gallery-inline-long">src/design-system/components/content/InlineCode/InlineCode.tsx</InlineCode>.
        </Typography>
      ),
    },
  ],
};

export default gallery;
