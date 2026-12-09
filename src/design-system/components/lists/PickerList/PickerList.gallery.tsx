import Box from "@mui/material/Box";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import PickerList, { type PickerItem } from "./PickerList";

const folder = <FolderOutlinedIcon fontSize="small" />;

const TREE: PickerItem[] = [
  { id: null, label: "Unfiled", icon: <InboxOutlinedIcon fontSize="small" /> },
  { id: "projects", label: "Projects", icon: folder },
  { id: "website", label: "Website", depth: 1, icon: folder },
  { id: "landing", label: "Landing page", depth: 2, icon: folder },
  { id: "archive", label: "Archive", icon: folder },
  { id: "y2025", label: "2025", depth: 1, icon: folder },
];

/** The app's favicon, standing in for a row's picture. */
const PICTURE = "/favicon.svg";

const TEAMS: PickerItem[] = [
  { id: "design", label: "Design team", caption: "29/04/2026", image: PICTURE },
  { id: "support", label: "Support team", caption: "29/04/2026", image: PICTURE },
  { id: "dev", label: "צוות פיתוח", caption: "21/05/2026", image: PICTURE },
  { id: "old", label: "Archived team", caption: "22/05/2026", disabled: true },
];

const gallery: GalleryModule = {
  section: "lists",
  title: "PickerList",
  demos: [
    {
      name: "A folder tree, indented by depth",
      render: () => (
        <WithState initial={"website" as string | null | undefined}>
          {(value, setValue) => <PickerList items={TREE} value={value} onChange={setValue} ariaLabel="Folder" testId="gallery-picker" />}
        </WithState>
      ),
    },
    {
      name: "Framed and scrolling, one row disabled (a folder's own subtree)",
      render: () => (
        <WithState initial={undefined as string | null | undefined}>
          {(value, setValue) => (
            <PickerList
              items={TREE.map((item) => (item.id === "landing" ? { ...item, disabled: true } : item))}
              value={value}
              onChange={setValue}
              ariaLabel="Move to"
              maxHeight={140}
              testId="gallery-picker-framed"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "Several at once, with pictures and dates",
      render: () => (
        <Box sx={{ maxWidth: 420 }}>
          <WithState<string[]> initial={["dev"]}>
            {(value, setValue) => (
              <PickerList multiple items={TEAMS} value={value} onChange={setValue} ariaLabel="Teams" testId="gallery-picker-many" />
            )}
          </WithState>
        </Box>
      ),
    },
    {
      name: "Read only — the picks read back",
      render: () => (
        <Box sx={{ maxWidth: 420 }}>
          <PickerList multiple items={TEAMS} value={["design", "dev"]} readOnly ariaLabel="Teams" testId="gallery-picker-read" />
        </Box>
      ),
    },
  ],
};

export default gallery;
