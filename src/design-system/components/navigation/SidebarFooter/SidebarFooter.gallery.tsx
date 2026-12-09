import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import SidebarFooter from "./SidebarFooter";

const gallery: GalleryModule = {
  section: "navigation",
  group: "sidebars",
  title: "SidebarFooter",
  demos: [
    {
      name: "The small print, each opening a dialog",
      render: () => (
        <Box sx={{ maxWidth: 320 }}>
          <SidebarFooter
            title="Acme © 2026"
            linksLabel="Legal"
            links={[
              { id: "cookies", label: "Cookies", onClick: () => {} },
              { id: "privacy", label: "Privacy policy", onClick: () => {} },
              { id: "terms", label: "Terms of service", onClick: () => {} },
            ]}
            testId="gallery-sidebar-footer"
          />
        </Box>
      ),
    },
    {
      name: "Links to pages, in Hebrew",
      render: () => (
        <Box sx={{ maxWidth: 320 }}>
          <SidebarFooter
            title="אקמה © 2026"
            linksLabel="מידע משפטי"
            links={[
              { id: "credits", label: "קרדיטים", link: { href: "#credits" } },
              { id: "terms", label: "תנאי שימוש", link: { href: "#terms" } },
            ]}
            testId="gallery-sidebar-footer-links"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
