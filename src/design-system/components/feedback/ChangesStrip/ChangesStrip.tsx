import type { ReactNode } from "react";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

import { linkProps, type LinkTarget } from "../../link";
import { HintButton } from "../../toolbars";
import FeedbackStrip from "../FeedbackStrip/FeedbackStrip";
import StatusText from "../StatusText/StatusText";

/** One of the strip's actions: its words (its name), what it does in a hint, and a click or a link. */
export type ChangesStripAction = {
  /** The button's words — its accessible name ("Update"). */
  label: string;
  /** What it does, a tooltip that describes it and never renames it ("Save the changes into this record"). */
  hint?: string;
  onClick?: () => void;
  /** Go somewhere instead (a record's settings, where a protection is switched off). */
  link?: LinkTarget;
  disabled?: boolean;
  /** A save is running: `aria-busy` and a spinner (with a `hint` only — `HintButton`'s). */
  busy?: boolean;
};

export type ChangesStripProps = {
  /** The strip's heading words ("Unsaved changes") — also the region's accessible name. */
  title: string;
  /** What changed, already worded ("3 rows added"), beside the title. */
  summary?: ReactNode;
  /** A line under it saying why an action is missing ("This record is protected; Update is in its settings"). */
  note?: ReactNode;
  /** Why the last save did not happen — announced as an `alert`. */
  problem?: ReactNode;
  /** Make the changes part of the record. Absent: nothing to update (a read-only record). */
  update?: ChangesStripAction;
  /** Keep the record as it was and save a copy with the changes. */
  copy?: ChangesStripAction;
  /** Drop the changes. Required: changes can always be dropped, so the strip always offers a way out. */
  discard: ChangesStripAction;
  /** The strip; its parts are `-summary`, `-note`, `-problem`, `-update`, `-copy`, `-discard`. */
  testId: string;
};

const ActionButton = ({ action, variant, color, testId }: { action: ChangesStripAction; variant: "contained" | "outlined" | "text"; color?: "success"; testId: string }) =>
  action.hint === undefined ? (
    <Button
      size="small"
      variant={variant}
      color={color}
      disabled={action.disabled}
      onClick={action.onClick}
      data-testid={testId}
      {...linkProps(action.link)}
    >
      {action.label}
    </Button>
  ) : (
    <HintButton
      hint={action.hint}
      variant={variant}
      color={color}
      disabled={action.disabled}
      busy={action.busy}
      onClick={action.onClick}
      link={action.link}
      testId={testId}
    >
      {action.label}
    </HintButton>
  );

/**
 * **What to do with unsaved changes** — the strip a screen shows while what
 * it holds differs from the record it opened: make them part of the record
 * (**Update**), keep the record and save a copy with them (**Save as copy**),
 * or drop them (**Discard**). A `FeedbackStrip` in the `success` tone, a named
 * `region`.
 *
 * - Update and Save as copy are optional (a read-only record has no Update —
 *   say why in `note`; a protected one may link to its settings instead,
 *   `update.link`); Discard is always there.
 * - Each action may carry a `hint` that **describes** it (`HintButton`), never
 *   renaming it.
 * - A save that failed says so in `problem`, as an `alert`.
 *
 * Presentational: what "changed" means and what each action does are the
 * screen's, as are its words. It pairs with the shell's unsaved-work guard
 * (`useUnsavedWorkGuard`, `views/main/unsavedWork.ts`): the strip offers the
 * ways out, the guard asks before leaving while it shows.
 */
function ChangesStrip({ title, summary, note, problem, update, copy, discard, testId }: ChangesStripProps) {
  return (
    <FeedbackStrip
      tone="success"
      ariaLabel={title}
      testId={testId}
      actions={
        <>
          {update !== undefined && <ActionButton action={update} variant="contained" color="success" testId={`${testId}-update`} />}
          {copy !== undefined && <ActionButton action={copy} variant="outlined" testId={`${testId}-copy`} />}
          <ActionButton action={discard} variant="text" testId={`${testId}-discard`} />
        </>
      }
    >
      <Typography variant="body2" dir="auto" sx={{ fontWeight: 600 }}>
        {title}
        {summary !== undefined && (
          <Typography
            component="span"
            variant="body2"
            dir="auto"
            data-testid={`${testId}-summary`}
            sx={{ color: "text.secondary", fontWeight: 400, marginInlineStart: 1 }}
          >
            {summary}
          </Typography>
        )}
      </Typography>
      {note !== undefined && (
        <Typography variant="caption" data-testid={`${testId}-note`} sx={{ display: "block", color: "text.secondary", mt: 0.25 }}>
          {note}
        </Typography>
      )}
      {problem !== undefined && (
        <StatusText tone="error" testId={`${testId}-problem`}>
          {problem}
        </StatusText>
      )}
    </FeedbackStrip>
  );
}

export default ChangesStrip;
