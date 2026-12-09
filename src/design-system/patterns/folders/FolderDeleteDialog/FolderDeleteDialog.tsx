import type { ReactNode } from "react";
import Typography from "@mui/material/Typography";

import { ConfirmDialog, type ExtraDialogProps } from "../../../components/dialogs";

export type FolderDeleteDialogProps = {
  open: boolean;
  /** "Delete folder: Clients". */
  title: string;
  /** What happens to what is in it — the caller's rule: "Its documents become Unfiled and its sub-folders move up." */
  message: ReactNode;
  /** How much is behind the click ("12 documents and 2 sub-folders"). Absent, no count line. */
  counts?: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  /** Delete; the dialog closes after it. */
  onConfirm: () => void;
  onClose: () => void;
  /**
   * The prefix of its ids: the dialog `<testId>-delete`, the message
   * `<testId>-delete-text`, the counts `<testId>-delete-counts`, the
   * buttons `<testId>-delete-cancel` and `<testId>-delete-confirm`.
   */
  testId: string;
  dialogProps?: ExtraDialogProps;
};

/**
 * **Delete a folder that is not empty** — the destructive confirm (a
 * contained red button, `ConfirmDialog tone="destructive"`), saying before it
 * runs what becomes of the contents (`message`, the app's rule — kept and
 * moved up, or deleted with it) and how much there is (`counts`). An empty
 * folder need not ask.
 */
function FolderDeleteDialog({ open, title, message, counts, confirmLabel, cancelLabel, onConfirm, onClose, testId, dialogProps }: FolderDeleteDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={() => {
        onConfirm();
        onClose();
      }}
      title={title}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      tone="destructive"
      testId={`${testId}-delete`}
      dialogProps={dialogProps}
    >
      <Typography variant="body2" data-testid={`${testId}-delete-text`}>
        {message}
      </Typography>
      {counts !== undefined && (
        <Typography variant="caption" data-testid={`${testId}-delete-counts`} sx={{ display: "block", mt: 1, color: "text.secondary" }}>
          {counts}
        </Typography>
      )}
    </ConfirmDialog>
  );
}

export default FolderDeleteDialog;
