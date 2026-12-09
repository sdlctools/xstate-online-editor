import { DEMO_CLIENTS_SUBTREE, DEMO_FOLDERS, DEMO_HEBREW_FOLDERS } from "../../../gallery/demoFolders";
import DialogFrame from "../../../gallery/DialogFrame";
import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import FolderMoveDialog, { type FolderMoveDialogLabels } from "./FolderMoveDialog";

const noop = () => {};
const LABELS: FolderMoveDialogLabels = { title: "Move folder", cancel: "Cancel", none: "Top level", untitled: "Untitled folder", picker: "Folder" };

const gallery: GalleryModule<PatternSectionId> = {
  section: "folders",
  title: "FolderMoveDialog",
  demos: [
    {
      name: "Moving Clients — its own subtree left out, its parent marked",
      render: () => (
        <DialogFrame height={380}>
          {(dialogProps) => (
            <FolderMoveDialog
              open
              folders={DEMO_FOLDERS}
              current="work"
              exclude={DEMO_CLIENTS_SUBTREE}
              onMove={noop}
              onClose={noop}
              labels={LABELS}
              testId="gallery-move"
              dialogProps={dialogProps}
            />
          )}
        </DialogFrame>
      ),
    },
    {
      name: "Moving a record — every folder, Unfiled marked",
      render: () => (
        <DialogFrame height={460}>
          {(dialogProps) => (
            <FolderMoveDialog
              open
              folders={DEMO_FOLDERS}
              current={null}
              onMove={noop}
              onClose={noop}
              labels={{ ...LABELS, title: "Move document", none: "Unfiled" }}
              testId="gallery-move-record"
              dialogProps={dialogProps}
            />
          )}
        </DialogFrame>
      ),
    },
    {
      name: "Hebrew names (switch to RTL)",
      render: () => (
        <DialogFrame height={340}>
          {(dialogProps) => (
            <FolderMoveDialog
              open
              folders={DEMO_HEBREW_FOLDERS}
              current="he-work"
              exclude={["he-clients"]}
              onMove={noop}
              onClose={noop}
              labels={{ title: "העברת התיקייה", cancel: "ביטול", none: "רמה עליונה", untitled: "תיקייה ללא שם", picker: "תיקייה" }}
              testId="gallery-move-he"
              dialogProps={dialogProps}
            />
          )}
        </DialogFrame>
      ),
    },
  ],
};

export default gallery;
