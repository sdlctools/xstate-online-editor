import Button from "@mui/material/Button";

import { BaseDialog, type ExtraDialogProps } from "../../../components/dialogs";
import { FolderPicker } from "../FolderPicker";
import type { FolderNode } from "../folderTree";

/** The dialog's words. */
export type FolderMoveDialogLabels = {
  /** "Move folder", "Move document". */
  title: string;
  cancel: string;
  /** The "none" row — "Top level" for a folder, "Unfiled" for a record. */
  none: string;
  /** What a folder with no name reads as ("Untitled folder"). */
  untitled: string;
  /** The picker's accessible name ("Folder"). */
  picker: string;
};

export type FolderMoveDialogProps = {
  open: boolean;
  /** Every folder in the reader's tree. */
  folders: readonly FolderNode[];
  /** Where the moved thing is now — its row is marked. */
  current: string | null | undefined;
  /** Folders it cannot go into — a moved folder's own subtree (`folderSubtree(folders, id)`). */
  exclude?: Iterable<string>;
  /** A pick moves it at once; the dialog does not close itself. */
  onMove: (folderId: string | null) => void;
  onClose: () => void;
  labels: FolderMoveDialogLabels;
  /**
   * The prefix of its ids: the dialog `<testId>-move-dialog`, the picker
   * `<testId>-picker` (each folder `<testId>-picker-<id>`), its none row
   * `<testId>-move-top`, Cancel `<testId>-move-cancel`.
   */
  testId: string;
  dialogProps?: ExtraDialogProps;
};

/**
 * **Where it moves** — a folder into another (never into its own subtree,
 * which the caller leaves out through `exclude`) or a record into a folder:
 * the `FolderPicker` in a `BaseDialog`, a pick moving it at once, Cancel the
 * only button.
 */
function FolderMoveDialog({ open, folders, current, exclude, onMove, onClose, labels, testId, dialogProps }: FolderMoveDialogProps) {
  return (
    <BaseDialog
      open={open}
      onClose={onClose}
      title={labels.title}
      testId={`${testId}-move-dialog`}
      dialogProps={dialogProps}
      actions={
        <Button onClick={onClose} data-testid={`${testId}-move-cancel`}>
          {labels.cancel}
        </Button>
      }
    >
      <FolderPicker
        folders={folders}
        value={current}
        onChange={onMove}
        noneLabel={labels.none}
        untitledLabel={labels.untitled}
        ariaLabel={labels.picker}
        exclude={exclude}
        testId={`${testId}-picker`}
        noneTestId={`${testId}-move-top`}
      />
    </BaseDialog>
  );
}

export default FolderMoveDialog;
