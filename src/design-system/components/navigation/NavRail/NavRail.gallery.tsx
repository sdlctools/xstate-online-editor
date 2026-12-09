import Box from "@mui/material/Box";
import AssessmentRoundedIcon from "@mui/icons-material/AssessmentRounded";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import InfoRoundedIcon from "@mui/icons-material/InfoRounded";

import type { GalleryModule } from "../../../gallery/types";
import NavRail from "./NavRail";

const gallery: GalleryModule = {
  section: "navigation",
  group: "sidebars",
  title: "NavRail",
  demos: [
    {
      name: "A narrowed sidebar — links, a folder's menu, the current one primary (hover for the names; switch to RTL)",
      render: () => (
        <Box component="nav" aria-label="Main navigation" sx={{ width: 56, p: 1, bgcolor: "background.sunken", borderInlineEnd: 1, borderColor: "divider" }}>
          <NavRail
            items={[
              { id: "home", label: "Home", icon: <HomeRoundedIcon fontSize="small" />, link: { href: "#home" }, current: true },
              {
                id: "reports",
                label: "Reports",
                icon: <AssessmentRoundedIcon fontSize="small" />,
                menu: [
                  { id: "monthly", label: "Reports / Monthly", link: { href: "#monthly" } },
                  { id: "yearly", label: "דוחות / שנתי", link: { href: "#yearly" } },
                ],
              },
              { id: "about", label: "About", icon: <InfoRoundedIcon fontSize="small" />, link: { href: "#about" } },
            ]}
            testId="gallery-nav-rail"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
