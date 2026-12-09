import DialogFrame from "../../../gallery/DialogFrame";
import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import FolderDeleteDialog from "./FolderDeleteDialog";

const noop = () => {};
const MESSAGE = "The folder goes; what is in it stays — its documents become Unfiled and its sub-folders move up.";

const gallery: GalleryModule<PatternSectionId> = {
  section: "folders",
  title: "FolderDeleteDialog",
  demos: [
    {
      name: "A nested folder — its counts under the message",
      render: () => (
        <DialogFrame height={300}>
          {(dialogProps) => (
            <FolderDeleteDialog
              open
              title="Delete folder: Clients"
              message={MESSAGE}
              counts="12 documents and 2 sub-folders"
              confirmLabel="Delete folder"
              cancelLabel="Cancel"
              onConfirm={noop}
              onClose={noop}
              testId="gallery-folder"
              dialogProps={dialogProps}
            />
          )}
        </DialogFrame>
      ),
    },
    {
      name: "A one-level folder — the message alone",
      render: () => (
        <DialogFrame height={260}>
          {(dialogProps) => (
            <FolderDeleteDialog
              open
              title="Delete folder: Personal"
              message="Its 4 documents go back to Unfiled."
              confirmLabel="Delete folder"
              cancelLabel="Cancel"
              onConfirm={noop}
              onClose={noop}
              testId="gallery-folder-flat"
              dialogProps={dialogProps}
            />
          )}
        </DialogFrame>
      ),
    },
    {
      name: "In Hebrew (switch to RTL)",
      render: () => (
        <DialogFrame height={300}>
          {(dialogProps) => (
            <FolderDeleteDialog
              open
              title="מחיקת התיקייה: לקוחות"
              message="התיקייה תימחק; המסמכים שבה יעברו ל״ללא תיקייה״ ותיקיות המשנה יעלו רמה."
              counts="12 מסמכים ו־2 תיקיות משנה"
              confirmLabel="מחיקת התיקייה"
              cancelLabel="ביטול"
              onConfirm={noop}
              onClose={noop}
              testId="gallery-folder-he"
              dialogProps={dialogProps}
            />
          )}
        </DialogFrame>
      ),
    },
  ],
};

export default gallery;
