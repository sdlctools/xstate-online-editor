import { DEMO_FOLDERS } from "../../../gallery/demoFolders";
import DialogFrame from "../../../gallery/DialogFrame";
import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import FolderNameDialog, { type FolderNameDialogLabels, type FolderNameDialogParents } from "./FolderNameDialog";

const noop = () => {};
const LABELS: FolderNameDialogLabels = { name: "Folder name", cancel: "Cancel", save: "Save" };
const PARENTS: FolderNameDialogParents = {
  folders: DEMO_FOLDERS,
  labels: { picker: "Make it in", none: "Top level", untitled: "Untitled folder" },
};

const framed = (title: string, initial: string, testId: string, { parents, labels = LABELS }: { parents?: FolderNameDialogParents; labels?: FolderNameDialogLabels } = {}) => (
  <DialogFrame height={parents === undefined ? 260 : 520}>
    {(dialogProps) => (
      <FolderNameDialog open title={title} initial={initial} onSave={noop} onClose={noop} labels={labels} parents={parents} testId={testId} dialogProps={dialogProps} />
    )}
  </DialogFrame>
);

const gallery: GalleryModule<PatternSectionId> = {
  section: "folders",
  title: "FolderNameDialog",
  demos: [
    { name: "A new folder — Save off until there is a name", render: () => framed("New folder", "", "gallery-new-folder") },
    { name: "A new folder with its parent — the top level by default", render: () => framed("New folder", "", "gallery-new-folder-parent", { parents: PARENTS }) },
    {
      name: "A new folder inside the one on screen (Clients)",
      render: () => framed("New folder", "", "gallery-new-folder-in", { parents: { ...PARENTS, initial: "clients" } }),
    },
    { name: "Renaming Clients", render: () => framed("Rename folder", "Clients", "gallery-rename-folder") },
    {
      name: "A Hebrew name (switch to RTL)",
      render: () => framed("שינוי שם התיקייה", "לקוחות", "gallery-rename-folder-he", { labels: { name: "שם התיקייה", cancel: "ביטול", save: "שמירה" } }),
    },
  ],
};

export default gallery;
