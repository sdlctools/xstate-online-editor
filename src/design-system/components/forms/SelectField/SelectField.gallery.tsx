import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CategoryIcon from "@mui/icons-material/Category";
import CircleOutlinedIcon from "@mui/icons-material/CircleOutlined";
import Crop32Icon from "@mui/icons-material/Crop32";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import RoundedCornerIcon from "@mui/icons-material/RoundedCorner";
import SettingsIcon from "@mui/icons-material/Settings";
import TranslateRoundedIcon from "@mui/icons-material/TranslateRounded";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import SelectField from "./SelectField";

const CATEGORIES = [
  { value: "INV", label: "INV Invoices" },
  { value: "RCP", label: "RCP Receipts" },
  { value: "CTR", label: "CTR Contracts and signed agreements" },
];

const gallery: GalleryModule = {
  section: "forms",
  group: "choices",
  title: "SelectField",
  demos: [
    {
      name: "With an “any” first choice (a filter)",
      render: () => (
        <WithState initial="">
          {(value, setValue) => (
            <SelectField label="Category" value={value} onChange={setValue} options={CATEGORIES} emptyOption="All categories" optionDir="ltr" testId="gallery-select" />
          )}
        </WithState>
      ),
    },
    {
      name: "Its label read, not drawn — a filter under its column's header (labelHidden)",
      render: () => (
        <WithState initial="">
          {(value, setValue) => (
            <SelectField label="Category" labelHidden value={value} onChange={setValue} options={CATEGORIES} emptyOption="All categories" optionDir="ltr" testId="gallery-select-hidden" />
          )}
        </WithState>
      ),
    },
    {
      name: "A required choice, full width",
      render: () => (
        <WithState initial="open">
          {(value, setValue) => (
            <SelectField
              label="Status"
              value={value}
              onChange={setValue}
              options={[
                { value: "open", label: "Open" },
                { value: "won", label: "Won" },
                { value: "lost", label: "Lost" },
              ]}
              fullWidth
              testId="gallery-select-status"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "In a column narrower than its floor — it fits, it does not overflow",
      render: () => (
        <WithState initial="open">
          {(value, setValue) => (
            <Box sx={{ width: 120, outline: "1px dashed", outlineColor: "divider" }}>
              <SelectField
                label="Status"
                value={value}
                onChange={setValue}
                options={[
                  { value: "open", label: "Open — waiting for an answer" },
                  { value: "won", label: "Won" },
                ]}
                testId="gallery-select-narrow"
              />
            </Box>
          )}
        </WithState>
      ),
    },
    {
      name: "Waiting for its choices — disabled, with a helper",
      render: () => (
        <SelectField label="Category" value="" onChange={() => {}} options={[]} emptyOption="All categories" disabled helperText="The categories are loading…" testId="gallery-select-off" />
      ),
    },
    {
      name: "Grouped choices — a heading over each run of a group (group)",
      render: () => (
        <WithState initial="b2">
          {(value, setValue) => (
            <SelectField
              label="Template"
              value={value}
              onChange={setValue}
              options={[
                { value: "b1", label: "Letter, short", group: "Letters" },
                { value: "b2", label: "Letter, long", group: "Letters" },
                { value: "r1", label: "Monthly report", group: "Reports" },
                { value: "r2", label: "דוח שנתי", group: "Reports" },
                { value: "blank", label: "A blank page" },
              ]}
              fullWidth
              testId="gallery-select-grouped"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "Icons in groups, with an “any” choice",
      render: () => (
        <WithState initial="">
          {(value, setValue) => (
            <SelectField
              label="Shape"
              value={value}
              onChange={setValue}
              emptyOption="Any shape"
              options={[
                { value: "rect", label: "Rectangle", icon: <Crop32Icon fontSize="small" />, group: "Basic shapes" },
                { value: "circle", label: "Circle", icon: <CircleOutlinedIcon fontSize="small" />, group: "Basic shapes" },
                { value: "round", label: "Round corners", icon: <RoundedCornerIcon fontSize="small" />, group: "Advanced shapes" },
                { value: "path", label: "Path", icon: <FavoriteBorderIcon fontSize="small" />, group: "Advanced shapes", disabled: true },
              ]}
              testId="gallery-select-shape"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "A line under each choice, a heading, actions at the end — a switcher",
      render: () => (
        <Box sx={{ maxWidth: 320 }}>
          <WithState initial="shared">
            {(value, setValue) => (
              <WithState initial="">
                {(ran, setRan) => (
                  <>
                    <SelectField
                      label="Folder"
                      value={value}
                      onChange={setValue}
                      fullWidth
                      options={[
                        { value: "drafts", label: "Drafts – to copy from", icon: <FolderRoundedIcon fontSize="small" />, group: "My folders", secondary: <><Chip size="small" variant="outlined" color="warning" label="private" /> 29/04/2026</> },
                        { value: "archive", label: "Drafts – archived", icon: <FolderRoundedIcon fontSize="small" />, group: "My folders", secondary: <><Chip size="small" variant="outlined" color="warning" label="private" /> 29/04/2026</> },
                        { value: "shared", label: "תיקייה משותפת", icon: <FolderRoundedIcon fontSize="small" />, group: "My folders", secondary: <><Chip size="small" variant="outlined" color="success" label="public" /> 21/05/2026</> },
                      ]}
                      actions={[
                        { id: "add", label: "Add a folder", secondary: "Opens a form", icon: <AddRoundedIcon fontSize="small" />, onSelect: () => setRan("Add a folder") },
                        { id: "manage", label: "Manage folders", secondary: "Opens the settings", icon: <SettingsIcon fontSize="small" />, onSelect: () => setRan("Manage folders") },
                      ]}
                      testId="gallery-select-folder"
                    />
                    <Box sx={{ mt: 1, typography: "caption", color: "text.secondary" }}>{ran === "" ? "No action run yet." : `Ran: ${ran}`}</Box>
                  </>
                )}
              </WithState>
            )}
          </WithState>
        </Box>
      ),
    },
    {
      name: "A tree, indented, a count at each end — a parent category",
      render: () => (
        <Box sx={{ maxWidth: 320 }}>
          <WithState initial="garden">
            {(value, setValue) => (
              <SelectField
                label="Parent category"
                value={value}
                onChange={setValue}
                fullWidth
                options={[
                  { value: "garden", label: "Garden", icon: <CategoryIcon fontSize="small" />, end: <Chip size="small" variant="outlined" label={0} /> },
                  { value: "tools", label: "Tools", icon: <CategoryIcon fontSize="small" />, end: <Chip size="small" variant="outlined" label={2} /> },
                  { value: "saws", label: "Hand saws", secondary: "Tools → Hand saws", level: 1, icon: <CategoryIcon fontSize="small" />, end: <Chip size="small" variant="outlined" label={0} /> },
                  { value: "drills", label: "מקדחות", secondary: "Tools → מקדחות", level: 1, icon: <CategoryIcon fontSize="small" />, end: <Chip size="small" variant="outlined" label={0} /> },
                ]}
                testId="gallery-select-category"
              />
            )}
          </WithState>
        </Box>
      ),
    },
    {
      name: "Several, the default language locked on (multiple, locked)",
      render: () => (
        <WithState<string[]> initial={["he", "en", "ja"]}>
          {(value, setValue) => (
            <SelectField
              label="Translations"
              multiple
              value={value}
              locked={["he"]}
              onChange={setValue}
              options={[
                { value: "en", label: "[EN] English", short: "en" },
                { value: "he", label: "[HE] עברית", short: "he" },
                { value: "fr", label: "[FR] Français", short: "fr" },
                { value: "ja", label: "[JA] 日本語", short: "ja" },
              ]}
              testId="gallery-select-translations"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "Short words when closed, with an “any” choice (short)",
      render: () => (
        <WithState initial="">
          {(value, setValue) => (
            <SelectField
              label="Language"
              value={value}
              onChange={setValue}
              emptyOption="Any language"
              options={[
                { value: "en", label: "English", short: "EN" },
                { value: "he", label: "עברית", short: "HE" },
              ]}
              testId="gallery-select-short"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "In a bar — no drawn label, the bar's colours, an icon, the code alone where the bar is narrow (a header's language)",
      render: () => (
        <Box sx={{ display: "flex", gap: 2, alignItems: "center", p: 1, bgcolor: "background.sunken", color: "text.primary" }}>
          {[false, true].map((narrow) => (
            <WithState key={String(narrow)} initial="en">
              {(value, setValue) => (
                <SelectField
                  look="bar"
                  label="Switch language"
                  startIcon={<TranslateRoundedIcon />}
                  options={[
                    { value: "en", label: "English", short: narrow ? "EN" : undefined },
                    { value: "he", label: "עברית", short: narrow ? "HE" : undefined },
                  ]}
                  value={value}
                  onChange={setValue}
                  testId={`gallery-select-bar${narrow ? "-narrow" : ""}`}
                />
              )}
            </WithState>
          ))}
        </Box>
      ),
    },
  ],
};

export default gallery;
