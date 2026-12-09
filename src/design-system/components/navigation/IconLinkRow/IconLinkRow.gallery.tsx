import Box from "@mui/material/Box";
import ChatRoundedIcon from "@mui/icons-material/ChatRounded";
import GitHubIcon from "@mui/icons-material/GitHub";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import YouTubeIcon from "@mui/icons-material/YouTube";

import type { GalleryModule } from "../../../gallery/types";
import IconLinkRow from "./IconLinkRow";

const away = (href: string) => ({ href, target: "_blank", rel: "noopener noreferrer" });

const gallery: GalleryModule = {
  section: "navigation",
  group: "sidebars",
  title: "IconLinkRow",
  demos: [
    {
      name: "Links out of the app, at a drawer's foot (each opens a tab)",
      render: () => (
        <Box sx={{ maxWidth: 320 }}>
          <IconLinkRow
            ariaLabel="Elsewhere"
            items={[
              { id: "code", icon: <GitHubIcon />, label: "Source code", link: away("#code") },
              { id: "docs", icon: <MenuBookRoundedIcon />, label: "Documentation", link: away("#docs") },
              { id: "chat", icon: <ChatRoundedIcon />, label: "קהילה", link: away("#chat") },
              { id: "videos", icon: <YouTubeIcon />, label: "Videos", link: away("#videos") },
            ]}
            testId="gallery-icon-link-row"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
