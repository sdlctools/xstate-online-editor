import Box from "@mui/material/Box";

import { DEMO_CLIENTS_SUBTREE, DEMO_HEBREW_FOLDERS, DEMO_UNTITLED_FOLDERS, demoManyFolders } from "../../../gallery/demoFolders";
import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import type { PatternSectionId } from "../../sections";
import type { FolderNode } from "../folderTree";
import FolderPicker from "./FolderPicker";

const MANY = demoManyFolders(6);

const demo = (
  folders: readonly FolderNode[],
  { exclude, maxHeight, noneLabel = "Unfiled", hebrew = false }: { exclude?: string[]; maxHeight?: number; noneLabel?: string; hebrew?: boolean } = {},
) => (
  <WithState<string | null | undefined> initial={null}>
    {(value, setValue) => (
      <Box sx={{ width: 300 }}>
        <FolderPicker
          folders={folders}
          value={value}
          onChange={setValue}
          noneLabel={noneLabel}
          untitledLabel={hebrew ? "תיקייה ללא שם" : "Untitled folder"}
          ariaLabel={hebrew ? "תיקייה" : "Folder"}
          exclude={exclude}
          maxHeight={maxHeight}
          testId="gallery-folder-picker"
        />
      </Box>
    )}
  </WithState>
);

const gallery: GalleryModule<PatternSectionId> = {
  section: "folders",
  title: "FolderPicker",
  demos: [
    { name: "Filing a record — Unfiled first, the tree indented, an untitled folder", render: () => demo(DEMO_UNTITLED_FOLDERS) },
    {
      name: "Moving Clients — its own subtree left out",
      render: () => demo(DEMO_UNTITLED_FOLDERS, { exclude: DEMO_CLIENTS_SUBTREE, noneLabel: "Top level" }),
    },
    { name: "No folders yet", render: () => demo([]) },
    { name: "Sixty-six folders in a scrolling frame", render: () => demo(MANY, { maxHeight: 220 }) },
    { name: "Hebrew names (switch to RTL — the indent mirrors)", render: () => demo(DEMO_HEBREW_FOLDERS, { noneLabel: "ללא תיקייה", hebrew: true }) },
  ],
};

export default gallery;
