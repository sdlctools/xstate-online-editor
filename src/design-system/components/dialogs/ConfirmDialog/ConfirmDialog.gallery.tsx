import Typography from "@mui/material/Typography";

import DialogFrame from "../../../gallery/DialogFrame";
import type { GalleryModule } from "../../../gallery/types";
import ConfirmDialog, { type ConfirmDialogProps } from "./ConfirmDialog";

const noop = () => {};

/** One framed, open confirm with the demo's own props. */
const framed = (props: Partial<ConfirmDialogProps>, height = 240) => (
  <DialogFrame height={height}>
    {(dialogProps) => (
      <ConfirmDialog
        open
        onClose={noop}
        onConfirm={noop}
        title="Reopen this order?"
        message="The changes made since are discarded."
        confirmLabel="Reopen"
        cancelLabel="Cancel"
        testId="gallery-confirm"
        dialogProps={dialogProps}
        {...props}
      />
    )}
  </DialogFrame>
);

const gallery: GalleryModule = {
  section: "dialogs",
  title: "ConfirmDialog",
  demos: [
    { name: "Default tone, contained confirm", render: () => framed({}) },
    {
      name: "Destructive, contained",
      render: () =>
        framed({
          tone: "destructive",
          title: "Delete this folder?",
          message: "Its contents move up to its parent.",
          confirmLabel: "Delete",
          children: (
            <Typography variant="caption" color="text.secondary">
              3 orders · 1 sub-folder
            </Typography>
          ),
        }, 260),
    },
    {
      name: "Destructive, text confirm",
      render: () =>
        framed({ tone: "destructive", confirmVariant: "text", title: "Cancel the order?", message: "The customer is told at once.", confirmLabel: "Cancel order" }),
    },
    {
      name: "The confirm under a screen's own test id (confirmTestId) — looks the same",
      render: () =>
        framed({ tone: "destructive", title: "Cancel the order?", message: "The customer is told at once.", confirmLabel: "Cancel order", confirmTestId: "gallery-confirm-ok" }),
    },
    {
      name: "Busy — carrying out the answer",
      render: () => framed({ tone: "destructive", busy: true, title: "Delete 12 orders?", message: "This cannot be undone.", confirmLabel: "Delete" }),
    },
    {
      name: "A ✕ and the buttons sharing the width",
      render: () =>
        framed({ title: "Warning", message: "Delete the record? This cannot be undone.", confirmLabel: "Delete", cancelLabel: "Close", tone: "destructive", closeLabel: "Close", fillActions: true }),
    },
    {
      name: "One answer — a notice (Success)",
      render: () => framed({ title: "Success", message: "The application was updated.", confirmLabel: "Done", cancelLabel: undefined, closeLabel: "Close" }, 280),
    },
    {
      name: "A server's words set apart — an error, in Hebrew",
      render: () =>
        framed(
          { title: "שגיאה", message: "הרשומה לא נשמרה.", detail: '{"name": ["This field is required."]}', confirmLabel: "סגירה", cancelLabel: undefined, closeLabel: "סגירה" },
          300,
        ),
    },
  ],
};

export default gallery;
