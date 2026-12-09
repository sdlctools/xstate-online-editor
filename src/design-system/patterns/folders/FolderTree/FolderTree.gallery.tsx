import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

import {
  DEMO_BROKEN_FOLDERS,
  DEMO_FOLDER_COUNTS,
  DEMO_FOLDER_TOTAL,
  DEMO_FOLDERS,
  DEMO_HEBREW_FOLDERS,
  DEMO_LONG_FOLDERS,
  DEMO_UNTITLED_FOLDERS,
  demoManyFolders,
} from "../../../gallery/demoFolders";
import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import { ancestorsOf } from "../../trees";
import type { PatternSectionId } from "../../sections";
import type { FolderNode } from "../folderTree";
import FolderTree, { type FolderTreeLabels } from "./FolderTree";
import { folderTreeNodes } from "./folderTreeNodes";

type State = { open: Set<string>; selected: string | null };

const LABELS: FolderTreeLabels = {
  tree: "Folders",
  hint: "Up and down arrows to move, right to open, left to close, Enter to go.",
  root: "All documents",
  toggle: (name, open) => `${open ? "Close" : "Open"} ${name}`,
  untitled: "Untitled folder",
};
const HEBREW_LABELS: FolderTreeLabels = {
  tree: "תיקיות",
  hint: "חצים למעלה ולמטה לתנועה, ימינה ושמאלה לפתיחה ולסגירה, Enter למעבר.",
  root: "כל המסמכים",
  toggle: (name, open) => `${open ? "סגירת" : "פתיחת"} ${name}`,
  untitled: "תיקייה ללא שם",
};
const NO_ROOT: FolderTreeLabels = { ...LABELS, root: undefined };
const MANY = demoManyFolders(100);

/** The tree over `folders`, its selection and open folders held by the demo as a screen would hold them. */
const demo = (
  folders: readonly FolderNode[],
  {
    selected = null,
    counts,
    rootCount,
    labels = LABELS,
    width = 280,
  }: { selected?: string | null; counts?: Record<string, number>; rootCount?: number; labels?: FolderTreeLabels; width?: number } = {},
) => (
  <WithState<State>
    initial={{ open: new Set(selected === null ? [] : ancestorsOf(folderTreeNodes(folders, { untitled: labels.untitled }), selected)), selected }}
  >
    {(state, set) => (
      <Box sx={{ width, display: "grid", gap: 1 }}>
        <Box sx={{ maxHeight: 360, overflowY: "auto", border: 1, borderColor: "divider", borderRadius: 1, py: 0.5 }}>
          <FolderTree
            folders={folders}
            counts={counts}
            rootCount={rootCount}
            selectedId={state.selected}
            onSelect={(next) => set((before) => ({ ...before, selected: next }))}
            open={state.open}
            onToggle={(id) =>
              set((before) => {
                const open = new Set(before.open);
                if (open.has(id)) open.delete(id);
                else open.add(id);
                return { ...before, open };
              })
            }
            labels={labels}
            testId="gallery-folder-tree"
          />
        </Box>
        <Typography variant="caption" color="text.secondary">
          selected: {state.selected ?? "null (all)"}
        </Typography>
      </Box>
    )}
  </WithState>
);

const gallery: GalleryModule<PatternSectionId> = {
  section: "folders",
  title: "FolderTree",
  demos: [
    {
      name: "Folders with counts, opened on the one selected (Acme)",
      render: () => demo(DEMO_FOLDERS, { selected: "acme", counts: DEMO_FOLDER_COUNTS, rootCount: DEMO_FOLDER_TOTAL }),
    },
    { name: "The top-level row selected, nothing open, no counts", render: () => demo(DEMO_FOLDERS) },
    { name: "No top-level row", render: () => demo(DEMO_FOLDERS, { labels: NO_ROOT, selected: "personal" }) },
    { name: "No folders — only the top-level row", render: () => demo([], { rootCount: 0 }) },
    { name: "One folder", render: () => demo(DEMO_FOLDERS.slice(4, 5)) },
    { name: "A folder with no name — its untitled label", render: () => demo(DEMO_UNTITLED_FOLDERS) },
    { name: "A half-broken list — a missing parent, a cycle — still shows each folder once", render: () => demo(DEMO_BROKEN_FOLDERS) },
    { name: "Long names — cut with an ellipsis", render: () => demo(DEMO_LONG_FOLDERS, { selected: "long-child", width: 220 }) },
    { name: "Hebrew names (switch the direction to RTL)", render: () => demo(DEMO_HEBREW_FOLDERS, { selected: "he-clients", labels: HEBREW_LABELS }) },
    { name: "1,100 folders — a closed folder mounts nothing", render: () => demo(MANY) },
  ],
};

export default gallery;
