import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import ArticleIcon from "@mui/icons-material/Article";
import EditIcon from "@mui/icons-material/Edit";
import TuneIcon from "@mui/icons-material/Tune";
import LaptopIcon from "@mui/icons-material/Laptop";
import PhotoIcon from "@mui/icons-material/Photo";
import SettingsIcon from "@mui/icons-material/Settings";
import ViewInArIcon from "@mui/icons-material/ViewInAr";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import PanelTabs, { type PanelTab, type PanelTabsProps } from "./PanelTabs";
import { tabPanelProps } from "./panelIds";

const PANEL_TABS: PanelTab[] = [
  { id: "details", label: "Details" },
  { id: "history", label: "History" },
  { id: "import", label: "Import" },
  { id: "export", label: "Export" },
  { id: "sharing", label: "Sharing" },
];

const live = (tabs: PanelTab[], initial: string, props: Partial<PanelTabsProps> = {}) => (
  <Box sx={{ maxWidth: 420 }}>
    <WithState initial={initial}>
      {(value, setValue) => (
        <>
          <PanelTabs tabs={tabs} value={value} onChange={setValue} ariaLabel="Panel" testId="gallery-tabs" {...props} />
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ p: 1 }}
            {...(props.idPrefix === undefined ? {} : tabPanelProps(props.idPrefix, value))}
          >
            The {value} tab's content.
          </Typography>
        </>
      )}
    </WithState>
  </Box>
);

const gallery: GalleryModule = {
  section: "tabs",
  title: "PanelTabs",
  demos: [
    { name: "Compact, full width — a side panel", render: () => live(PANEL_TABS, "details") },
    {
      name: "Each tab naming its panel (idPrefix)",
      render: () => live(PANEL_TABS, "history", { idPrefix: "gallery-linked" }),
    },
    {
      name: "A disabled tab",
      render: () => live([...PANEL_TABS.slice(0, 2), { id: "billing", label: "Billing", disabled: true }, PANEL_TABS[4]], "details"),
    },
    {
      name: "Tall — a dialog's strip",
      render: () =>
        live(
          [
            { id: "general", label: "General" },
            { id: "members", label: "Members" },
            { id: "advanced", label: "Advanced" },
          ],
          "general",
          { size: "tall" },
        ),
    },
    {
      name: "Vertical — a sidebar of sections (the theme editor's)",
      render: () => (
        <Box sx={{ display: "flex", maxWidth: 420 }}>
          <WithState initial="light">
            {(value, setValue) => (
              <>
                <PanelTabs
                  tabs={[
                    { id: "theme", label: "Theme" },
                    { id: "light", label: "Palette — light" },
                    { id: "dark", label: "Palette — dark" },
                    { id: "typography", label: "Typography" },
                  ]}
                  value={value}
                  onChange={setValue}
                  orientation="vertical"
                  ariaLabel="Sections"
                  idPrefix="gallery-vertical"
                  testId="gallery-tabs-vertical"
                />
                <Typography variant="body2" color="text.secondary" sx={{ p: 2 }} {...tabPanelProps("gallery-vertical", value)}>
                  The {value} section's fields.
                </Typography>
              </>
            )}
          </WithState>
        </Box>
      ),
    },
    {
      name: "Link tabs, sized to their words — a routed strip",
      render: () => (
        <PanelTabs
          ariaLabel="Settings"
          value="storage"
          fullWidth={false}
          tabs={[
            { id: "export", label: "Export", link: { href: "#export" } },
            { id: "import", label: "Import", link: { href: "#import" } },
            { id: "storage", label: "Storage", link: { href: "#storage" } },
            { id: "appearance", label: "Appearance", link: { href: "#appearance" } },
          ]}
          testId="gallery-tabs-links"
        />
      ),
    },
    {
      name: "look=\"cards\" — a widget's tab bar, one tab off",
      render: () => (
        <WithState initial="edit">
          {(value, setValue) => (
            <PanelTabs
              look="cards"
              ariaLabel="Steps"
              value={value}
              onChange={setValue}
              tabs={[
                { id: "preview", icon: <PhotoIcon />, label: "Preview", caption: "Last saved" },
                { id: "edit", icon: <EditIcon />, label: "Editor", caption: "טיוטה מספר 3" },
                { id: "3d", icon: <ViewInArIcon />, label: "3D View", caption: "Edit first", disabled: true },
              ]}
              testId="gallery-panel-tabs-cards"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "look=\"icons\" — a side panel's tabs",
      render: () => (
        <Box sx={{ maxWidth: 300 }}>
          <WithState initial="info">
            {(value, setValue) => (
              <PanelTabs
                look="icons"
                ariaLabel="Details"
                value={value}
                onChange={setValue}
                tabs={[
                  { id: "info", icon: <SettingsIcon />, label: "Info" },
                  { id: "description", icon: <ArticleIcon />, label: "Description" },
                  { id: "settings", icon: <TuneIcon />, label: "Settings" },
                ]}
                testId="gallery-panel-tabs-icons"
              />
            )}
          </WithState>
        </Box>
      ),
    },
    {
      name: "look=\"icons\", fullWidth={false} — a screen body's tabs, each as wide as its words",
      render: () => (
        <WithState initial="profile">
          {(value, setValue) => (
            <PanelTabs
              look="icons"
              fullWidth={false}
              ariaLabel="Account"
              value={value}
              onChange={setValue}
              tabs={[
                { id: "profile", icon: <AccountCircleIcon />, label: "Profile" },
                { id: "teams", icon: <AccountTreeIcon />, label: "Teams" },
                { id: "projects", icon: <EditIcon />, label: "Projects" },
                { id: "devices", icon: <LaptopIcon />, label: "מכשירים" },
              ]}
              testId="gallery-panel-tabs-icons-sized"
            />
          )}
        </WithState>
      ),
    },
  ],
};

export default gallery;
