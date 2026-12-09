import Box from "@mui/material/Box";
import CreateNewFolderRoundedIcon from "@mui/icons-material/CreateNewFolderRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import DriveFileMoveRoundedIcon from "@mui/icons-material/DriveFileMoveRounded";
import DriveFileRenameOutlineRoundedIcon from "@mui/icons-material/DriveFileRenameOutlineRounded";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";

import type { LinkTarget } from "../../../components/link";
import { IconAction } from "../../../components/toolbars";
import { FOLDER_ACTIONS, type FolderAction } from "./folderActions";

/** One action as offered: its name, and what it does — a callback or a link. */
export type FolderActionSpec = {
  /** Its tooltip and accessible name — **required**. Name the folder in it ("Rename Clients"), so a list of folders reads apart. */
  label: string;
  /** Shown but off — a download of an empty folder. */
  disabled?: boolean;
} & ({ onClick: () => void; link?: undefined } | { link: LinkTarget; onClick?: undefined });

export type FolderActionsProps = {
  /** The folder's id — the tail of every action's test id. */
  folderId: string;
  /** The actions offered, each with its name: an action left out is not shown. The order is always `FOLDER_ACTIONS`'. */
  actions: Partial<Record<FolderAction, FolderActionSpec>>;
  /** The prefix of each action's test id: `<testId>-<action>-<folderId>` (`folders-rename-clients`). */
  testId: string;
};

const ICONS: Record<FolderAction, typeof DownloadRoundedIcon> = {
  new: CreateNewFolderRoundedIcon,
  upload: UploadFileRoundedIcon,
  download: DownloadRoundedIcon,
  rename: DriveFileRenameOutlineRoundedIcon,
  move: DriveFileMoveRoundedIcon,
  delete: DeleteOutlineRoundedIcon,
};

/**
 * **A folder's actions** — the same icons, in the same order, on every folder
 * an app shows: a new folder inside it, an upload into it, its download,
 * rename, move and delete. A list says which it offers by the actions it
 * passes (one-level folders no move, a read-only list only the download).
 * Each is an `IconAction`: its label the tooltip and the accessible name.
 *
 * Presentational: every action is the caller's callback, or a link.
 */
function FolderActions({ folderId, actions, testId }: FolderActionsProps) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
      {FOLDER_ACTIONS.map((action) => {
        const spec = actions[action];
        if (spec === undefined) return null;
        const Icon = ICONS[action];
        return (
          <IconAction
            key={action}
            label={spec.label}
            onClick={spec.onClick}
            link={spec.link}
            disabled={spec.disabled}
            testId={`${testId}-${action}-${folderId}`}
          >
            <Icon fontSize="small" />
          </IconAction>
        );
      })}
    </Box>
  );
}

export default FolderActions;
