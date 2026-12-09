import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import FolderActions from "./FolderActions";

const noop = () => {};

const gallery: GalleryModule<PatternSectionId> = {
  section: "folders",
  title: "FolderActions",
  demos: [
    {
      name: "A nested folder — download, rename, move, delete",
      render: () => (
        <FolderActions
          folderId="clients"
          actions={{
            download: { label: "Download Clients", onClick: noop },
            rename: { label: "Rename Clients", onClick: noop },
            move: { label: "Move Clients", onClick: noop },
            delete: { label: "Delete Clients", onClick: noop },
          }}
          testId="gallery-folder-actions"
        />
      ),
    },
    {
      name: "An empty one-level folder — its download off, no move",
      render: () => (
        <FolderActions
          folderId="empty"
          actions={{
            download: { label: "Download An empty folder", onClick: noop, disabled: true },
            rename: { label: "Rename An empty folder", onClick: noop },
            delete: { label: "Delete An empty folder", onClick: noop },
          }}
          testId="gallery-folder-actions-empty"
        />
      ),
    },
    {
      name: "All six, the upload a link — Hebrew names (switch to RTL)",
      render: () => (
        <FolderActions
          folderId="he-work"
          actions={{
            new: { label: "תיקייה חדשה בתוך עבודה", onClick: noop },
            upload: { label: "העלאה אל עבודה", link: { href: "/upload?folder=he-work" } },
            download: { label: "הורדת עבודה", onClick: noop },
            rename: { label: "שינוי שם של עבודה", onClick: noop },
            move: { label: "העברת עבודה", onClick: noop },
            delete: { label: "מחיקת עבודה", onClick: noop },
          }}
          testId="gallery-folder-actions-all"
        />
      ),
    },
  ],
};

export default gallery;
