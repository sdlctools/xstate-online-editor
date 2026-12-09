import type { ReactElement, ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import ConstructionIcon from "@mui/icons-material/Construction";

import type { VisibleLabel } from "../../a11y";
import BaseDialog, { type ExtraDialogProps } from "../BaseDialog/BaseDialog";

/** One thing the reader should know: a decorative icon (an emoji, an icon), its words in bold, a line under them. */
export type NoticeItem = { id: string; icon?: ReactNode; title: VisibleLabel; text?: ReactNode };

export type NoticeDialogProps = {
  open: boolean;
  /** The dismiss button, Escape or the backdrop — the host remembers it (`useNoticeDismissal`). */
  onDismiss: () => void;
  /** What the notice is about ("This app is still in development") — the dialog's name. */
  title: VisibleLabel;
  /** Decoration before the title — the app's logo, with `alt=""`. Hidden from a screen reader. Absent, none. */
  image?: ReactNode;
  /** A small warning chip over the body ("Early beta"). Absent, none. */
  badge?: VisibleLabel;
  /** The chip's icon. Absent, a construction sign; `null` for none. */
  badgeIcon?: ReactElement | null;
  /** A line under the chip ("Use it with caution"). Absent, none. */
  intro?: ReactNode;
  /** What to expect, as a list. Absent, none. */
  items?: readonly NoticeItem[];
  /** Anything more, after the list. */
  children?: ReactNode;
  /** The one button ("Got it", "Don't show again"). */
  dismissLabel: VisibleLabel;
  /** The paper's cap; `xs` (the default) or `sm` for a longer notice. */
  width?: "xs" | "sm";
  dialogProps?: ExtraDialogProps;
  /** The dialog's test id; the parts `-image`, `-badge`, `-intro`, `-item-<id>` and `-dismiss`. */
  testId: string;
};

/**
 * **A notice met on the first visit** — an early beta, a change of terms, a
 * maintenance window: a title (with a logo before it, if any), a warning chip,
 * a line of introduction and a list of what to expect, each led by a
 * decorative icon; one button to dismiss it. Presentational: whether it is
 * open is the host's, usually `useNoticeDismissal` (in this folder), which
 * keeps the dismissal for a number of days.
 */
function NoticeDialog({
  open,
  onDismiss,
  title,
  image,
  badge,
  badgeIcon,
  intro,
  items,
  children,
  dismissLabel,
  width = "xs",
  dialogProps,
  testId,
}: NoticeDialogProps) {
  return (
    <BaseDialog
      open={open}
      onClose={onDismiss}
      title={
        image === undefined ? (
          title
        ) : (
          <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Box component="span" aria-hidden sx={{ display: "flex", flexShrink: 0 }} data-testid={`${testId}-image`}>
              {image}
            </Box>
            <span>{title}</span>
          </Box>
        )
      }
      width={width}
      testId={testId}
      dialogProps={dialogProps}
      actions={
        <Button variant="contained" onClick={onDismiss} data-testid={`${testId}-dismiss`}>
          {dismissLabel}
        </Button>
      }
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {(badge !== undefined || intro !== undefined) && (
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 1 }}>
            {badge !== undefined && (
              <Chip
                size="small"
                color="warning"
                variant="outlined"
                icon={badgeIcon === undefined ? <ConstructionIcon aria-hidden /> : (badgeIcon ?? undefined)}
                label={badge}
                data-testid={`${testId}-badge`}
              />
            )}
            {intro !== undefined && (
              <Typography variant="body1" color="text.secondary" data-testid={`${testId}-intro`}>
                {intro}
              </Typography>
            )}
          </Box>
        )}
        {items !== undefined && items.length > 0 && (
          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 1.5 }}>
            {items.map((item) => (
              <Box component="li" key={item.id} sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }} data-testid={`${testId}-item-${item.id}`}>
                {item.icon !== undefined && (
                  <Box component="span" aria-hidden sx={{ display: "flex", fontSize: "1.5rem", lineHeight: 1.25, flexShrink: 0 }}>
                    {item.icon}
                  </Box>
                )}
                <Box>
                  <Typography variant="subtitle2" component="p">
                    {item.title}
                  </Typography>
                  {item.text !== undefined && (
                    <Typography variant="body2" color="text.secondary">
                      {item.text}
                    </Typography>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        )}
        {children}
      </Box>
    </BaseDialog>
  );
}

export default NoticeDialog;
