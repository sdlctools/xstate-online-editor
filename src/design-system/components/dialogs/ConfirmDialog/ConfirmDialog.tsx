import type { ReactNode } from "react";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import DialogContentText from "@mui/material/DialogContentText";

import type { VisibleLabel } from "../../a11y";
import ActionBar from "../../toolbars/ActionBar/ActionBar";
import BaseDialog, { type ExtraDialogProps } from "../BaseDialog/BaseDialog";
import { monospaceOf } from "../../../theme/typography";

export type ConfirmDialogProps = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: VisibleLabel;
  /** The question's body — one `DialogContentText` paragraph. */
  message?: ReactNode;
  /** Anything under the message (counts, a list, an error slot). */
  children?: ReactNode;
  /** A server's words, set apart and kept as they came (an API error's reply), under the message. */
  detail?: string;
  confirmLabel: VisibleLabel;
  /** Absent, the confirm stands alone — a notice to acknowledge ("Done"), not a question. */
  cancelLabel?: VisibleLabel;
  /** A ✕ at the title's end, named by these words, that cancels. */
  closeLabel?: string;
  /** The buttons share the dialog's width, each as wide as the other. */
  fillActions?: boolean;
  /** `destructive` paints the confirm in the error colour. */
  tone?: "default" | "destructive";
  /** A contained confirm (the default) or a text one. */
  confirmVariant?: "contained" | "text";
  /** The answer is being carried out: both buttons off, a spinner in the confirm, no closing. */
  busy?: boolean;
  /** Turns the confirm off without the busy look — a choice not yet valid. */
  confirmDisabled?: boolean;
  width?: "xs" | "sm";
  /** The root's test id; the parts are `-message`, `-cancel` and `-confirm`. */
  testId: string;
  /**
   * The confirm button's own test id, for a screen whose tests named it
   * before it moved onto this dialog.
   * Absent, it is `<testId>-confirm`.
   */
  confirmTestId?: string;
  /** The cancel button's and the title's own test ids — see `confirmTestId`. */
  cancelTestId?: string;
  titleTestId?: string;
  dialogProps?: ExtraDialogProps;
};

/**
 * **A question with two answers**: Cancel, then the confirm at the
 * inline end. The one shape for every "are you sure?" — its tone, button
 * style and busy state are props, so a screen never writes its own. Without
 * a `cancelLabel` it is a notice with one answer ("Done"); a `detail` sets a
 * server's words apart; `closeLabel` adds a ✕ and `fillActions` shares the
 * width (a warning, a success, an error notice).
 */
function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  children,
  detail,
  confirmLabel,
  cancelLabel,
  closeLabel,
  fillActions = false,
  tone = "default",
  confirmVariant = "contained",
  busy = false,
  confirmDisabled = false,
  width = "xs",
  testId,
  confirmTestId = `${testId}-confirm`,
  cancelTestId = `${testId}-cancel`,
  titleTestId,
  dialogProps,
}: ConfirmDialogProps) {
  const color = tone === "destructive" ? "error" : "primary";
  const body =
    message === undefined && children === undefined && detail === undefined ? undefined : (
      <>
        {message !== undefined && (
          <DialogContentText data-testid={`${testId}-message`}>{message}</DialogContentText>
        )}
        {detail !== undefined && (
          <Box
            component="pre"
            dir="ltr"
            data-testid={`${testId}-detail`}
            sx={{ m: 0, mt: 1, p: 1, borderRadius: 1, bgcolor: "action.hover", typography: "body2", fontFamily: monospaceOf, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
          >
            {detail}
          </Box>
        )}
        {children}
      </>
    );
  const buttons = (
    <>
      {cancelLabel !== undefined && (
        <Button onClick={onClose} disabled={busy} data-testid={cancelTestId}>
          {cancelLabel}
        </Button>
      )}
      <Button
        onClick={onConfirm}
        color={color}
        variant={confirmVariant}
        disabled={busy || confirmDisabled}
        aria-busy={busy || undefined}
        startIcon={busy ? <CircularProgress aria-hidden size={16} color="inherit" /> : undefined}
        data-testid={confirmTestId}
      >
        {confirmLabel}
      </Button>
    </>
  );
  return (
    <BaseDialog
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={title}
      width={width}
      testId={testId}
      titleTestId={titleTestId}
      dialogProps={dialogProps}
      closeLabel={busy ? undefined : closeLabel}
      actions={
        fillActions ? (
          <Box sx={{ flex: "1 1 auto" }}>
            <ActionBar justify="fill" testId={`${testId}-actions-row`}>
              {buttons}
            </ActionBar>
          </Box>
        ) : (
          buttons
        )
      }
    >
      {body}
    </BaseDialog>
  );
}

export default ConfirmDialog;
