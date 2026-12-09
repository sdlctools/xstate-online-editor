import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import CheckIcon from "@mui/icons-material/Check";

import type { VisibleLabel } from "../../a11y";
import BaseDialog, { type ExtraDialogProps } from "../BaseDialog/BaseDialog";

/** One section: an icon beside its heading, then its words. The icon is decorative; the heading names the section. */
export type DialogSection = { id: string; icon: ReactNode; title: VisibleLabel; body: ReactNode };

export type SectionedDialogProps = {
  open: boolean;
  /** The Close button, Escape or the backdrop. */
  onClose: () => void;
  title: VisibleLabel;
  sections: readonly DialogSection[];
  /** The button at the foot ("Close"). */
  closeLabel: VisibleLabel;
  dialogProps?: ExtraDialogProps;
  /** The dialog's test id; a section `<testId>-section-<id>`, the button `<testId>-close`. */
  testId: string;
};

/**
 * **A notice read in sections** — a privacy notice, the terms, what is stored
 * and why: the title, then each section's `h3` with an icon beside it and its
 * words under it, the body scrolling between rules, one Close at the foot.
 */
function SectionedDialog({ open, onClose, title, sections, closeLabel, dialogProps, testId }: SectionedDialogProps) {
  return (
    <BaseDialog
      open={open}
      onClose={onClose}
      title={title}
      width="sm"
      dividers
      dialogProps={dialogProps}
      testId={testId}
      actions={
        <Button startIcon={<CheckIcon />} onClick={onClose} data-testid={`${testId}-close`} sx={{ textTransform: "none" }}>
          {closeLabel}
        </Button>
      }
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {sections.map((section) => (
          <Box component="section" key={section.id} data-testid={`${testId}-section-${section.id}`}>
            <Typography variant="subtitle1" component="h3" sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 600, m: 0, mb: 0.75 }}>
              <Box component="span" aria-hidden sx={{ display: "flex" }}>
                {section.icon}
              </Box>
              {section.title}
            </Typography>
            <Typography variant="body2" component="div" sx={{ "& p": { m: 0, mb: 1 }, "& ul": { m: 0, paddingInlineStart: 2.5 } }}>
              {section.body}
            </Typography>
          </Box>
        ))}
      </Box>
    </BaseDialog>
  );
}

export default SectionedDialog;
