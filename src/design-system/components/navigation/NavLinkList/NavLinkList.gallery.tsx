import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import ArchiveRoundedIcon from "@mui/icons-material/ArchiveRounded";
import AssessmentRoundedIcon from "@mui/icons-material/AssessmentRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import EventRoundedIcon from "@mui/icons-material/EventRounded";
import ExtensionRoundedIcon from "@mui/icons-material/ExtensionRounded";
import GroupRoundedIcon from "@mui/icons-material/GroupRounded";
import LaptopRoundedIcon from "@mui/icons-material/LaptopRounded";
import StorefrontRoundedIcon from "@mui/icons-material/StorefrontRounded";
import TodayRoundedIcon from "@mui/icons-material/TodayRounded";
import WebRoundedIcon from "@mui/icons-material/WebRounded";

import type { GalleryModule } from "../../../gallery/types";
import NavLinkList from "./NavLinkList";

/** A picture for the badge: the app's own favicon, as a collection's thumbnail. */
const PICTURE = "/favicon.svg";

const gallery: GalleryModule = {
  section: "navigation",
  group: "sidebars",
  title: "NavLinkList",
  demos: [
    {
      name: "A side panel's index, one row current, one disabled",
      render: () => (
        <Box sx={{ maxWidth: 320, bgcolor: "background.paper" }}>
          <NavLinkList
            heading="Reports"
            items={[
              { id: "daily", icon: <TodayRoundedIcon />, title: "Daily", caption: "totals by day", link: { href: "#daily" }, current: true },
              { id: "weekly", icon: <EventRoundedIcon />, title: "Weekly", caption: "totals by week", link: { href: "#weekly" } },
              { id: "monthly", icon: <CalendarMonthRoundedIcon />, title: "Monthly", caption: "totals by month", link: { href: "#monthly" } },
              { id: "summary", icon: <AssessmentRoundedIcon />, title: "סיכום שנתי", caption: "לפי שנה", link: { href: "#summary" } },
              { id: "archive", icon: <ArchiveRoundedIcon />, title: "Archive", caption: "older reports", disabled: true },
            ]}
            testId="gallery-nav-links"
          />
        </Box>
      ),
    },
    {
      name: "A picture for the badge, its heading an h3",
      render: () => (
        <Box sx={{ maxWidth: 320, bgcolor: "background.paper" }}>
          <NavLinkList
            heading="Collections"
            headingLevel={3}
            items={[
              { id: "starter", image: PICTURE, title: "Starter collection", caption: "public", link: { href: "#starter" } },
              { id: "hebrew", image: PICTURE, title: "אוסף לדוגמה", caption: "ציבורי", link: { href: "#hebrew" } },
            ]}
            testId="gallery-nav-links-pictures"
          />
        </Box>
      ),
    },
    {
      name: "Framed, with counts and chips, the current row outlined in primary (its heading read, not shown)",
      render: () => (
        <Box sx={{ maxWidth: 380, bgcolor: "background.paper" }}>
          <NavLinkList
            heading="Apps"
            hideHeading
            framed
            items={[
              { id: "integrations", icon: <ExtensionRoundedIcon />, title: "Integrations", caption: "Third-party services", badge: <Chip size="small" label="github" />, link: { href: "#integrations" } },
              { id: "shared", icon: <GroupRoundedIcon />, title: "Shared apps", caption: "Several users each", badge: <Chip size="small" label={0} />, link: { href: "#shared" } },
              { id: "static", icon: <LaptopRoundedIcon />, title: "Static apps", caption: "Plain pages", badge: <Chip size="small" label={1} />, link: { href: "#static" }, current: true },
              { id: "shops", icon: <StorefrontRoundedIcon />, title: "Shops", caption: "Selling online", badge: <Chip size="small" label={0} />, link: { href: "#shops" } },
              { id: "landing", icon: <WebRoundedIcon />, title: "דפי נחיתה", caption: "טפסים פשוטים", badge: <Chip size="small" label={0} />, link: { href: "#landing" } },
            ]}
            testId="gallery-nav-link-list-framed"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
